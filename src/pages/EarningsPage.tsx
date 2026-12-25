import React, { useMemo, useState } from 'react';
import { DailyReport, ProfitLossCycle, SystemSettings, UserProfile } from '../types';
import { formatINRWithDecimals } from '../services/calculationService';
import { deleteProfitLossCycle, saveProfitLossCycle } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';
import { useAuth } from '../context/AuthContext';
import { BillingCycleModal } from '../components/profit-loss/BillingCycleModal';
import { Plus, Edit, Trash2, AlertTriangle, Calculator } from 'lucide-react';

interface EarningsPageProps {
  reports: DailyReport[];
  users: UserProfile[];
  settings: SystemSettings;
  cycles?: ProfitLossCycle[];
  searchQuery?: string;
  onCyclesChange?: (cycles: ProfitLossCycle[]) => void;
}

const sortCycles = (list: ProfitLossCycle[]): ProfitLossCycle[] =>
  [...list].sort((a, b) => {
    const dateCmp = (b.paymentDate || '').localeCompare(a.paymentDate || '');
    if (dateCmp !== 0) return dateCmp;
    return (b.periodKey || '').localeCompare(a.periodKey || '');
  });

export const EarningsPage: React.FC<EarningsPageProps> = ({
  reports = [],
  users = [],
  cycles = [],
  searchQuery = '',
  onCyclesChange
}) => {
  const { adminProfile, currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<ProfitLossCycle | null>(null);
  const [syncNotice, setSyncNotice] = useState<string>('');

  const filteredCycles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortCycles(cycles);
    return sortCycles(
      cycles.filter(c =>
        (c.billingPeriod || '').toLowerCase().includes(q) ||
        (c.paymentDate || '').toLowerCase().includes(q) ||
        (c.periodKey || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
      )
    );
  }, [cycles, searchQuery]);

  // Aggregate highlights across all saved billing cycles
  const totals = useMemo(() => {
    return cycles.reduce(
      (acc, c) => ({
        grossWithTds: acc.grossWithTds + (Number(c.grossWithTds) || 0),
        paidByCompany: acc.paidByCompany + (Number(c.netPayment) || 0),
        totalParcels: acc.totalParcels + (Number(c.companyParcels) || 0),
        dbTotalPaid: acc.dbTotalPaid + (Number(c.dbPaidTotal) || 0),
        totalNetProfit: acc.totalNetProfit + (Number(c.netProfit) || 0),
        totalTds: acc.totalTds + (Number(c.tdsAmount) || 0)
      }),
      {
        grossWithTds: 0,
        paidByCompany: 0,
        totalParcels: 0,
        dbTotalPaid: 0,
        totalNetProfit: 0,
        totalTds: 0
      }
    );
  }, [cycles]);

  const adminUid = adminProfile?.uid || currentUser?.uid || 'admin';
  const adminEmail = adminProfile?.email || currentUser?.email || 'admin';

  const handleOpenAdd = () => {
    setEditingCycle(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cycle: ProfitLossCycle) => {
    setEditingCycle(cycle);
    setIsModalOpen(true);
  };

  const handleSaveCycle = async (cycle: ProfitLossCycle, isEdit: boolean) => {
    const result = await saveProfitLossCycle(cycle);
    const updatedList = sortCycles([cycle, ...cycles.filter(item => item.id !== cycle.id)]);
    if (onCyclesChange) onCyclesChange(updatedList);

    if (!result.syncedToFirebase) {
      setSyncNotice(result.error || 'Saved locally only. Deploy database.rules.json to sync with Firebase.');
    } else {
      setSyncNotice('');
    }

    await logAdminAction(
      adminUid,
      adminEmail,
      isEdit ? 'PROFIT_LOSS_CYCLE_UPDATED' : 'PROFIT_LOSS_CYCLE_CREATED',
      cycle.id,
      cycle.billingPeriod,
      {
        paymentDate: cycle.paymentDate,
        companyParcels: cycle.companyParcels,
        dbParcels: cycle.dbParcels,
        grossWithTds: cycle.grossWithTds,
        tdsAmount: cycle.tdsAmount,
        netPayment: cycle.netPayment,
        dbPaidTotal: cycle.dbPaidTotal,
        netProfit: cycle.netProfit
      }
    );
  };

  const handleDeleteCycle = async (cycle: ProfitLossCycle) => {
    if (!window.confirm(`Delete billing cycle "${cycle.billingPeriod}" (${cycle.paymentDate})?`)) {
      return;
    }

    const result = await deleteProfitLossCycle(cycle.id);
    if (onCyclesChange) {
      onCyclesChange(cycles.filter(item => item.id !== cycle.id));
    }

    if (!result.syncedToFirebase) {
      setSyncNotice(result.error || 'Deleted locally only. Deploy database.rules.json to sync with Firebase.');
    } else {
      setSyncNotice('');
    }

    await logAdminAction(
      adminUid,
      adminEmail,
      'PROFIT_LOSS_CYCLE_DELETED',
      cycle.id,
      cycle.billingPeriod,
      { paymentDate: cycle.paymentDate, netProfit: cycle.netProfit }
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Firebase Rules Sync Warning (only shown if remote write is denied) */}
      {syncNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Local backup active:</span> {syncNotice}
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice('')}
            className="text-amber-700 hover:text-amber-950 font-semibold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Highlight Summary Cards (Exact requested order) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-slate-600">Total (With TDS)</p>
          <p className="text-lg sm:text-xl font-extrabold text-[#1a1208] font-mono tabular-nums mt-1">
            {formatINRWithDecimals(totals.grossWithTds)}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-blue-50 border border-blue-200 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-blue-700">Paid by Company</p>
          <p className="text-lg sm:text-xl font-extrabold text-blue-700 font-mono tabular-nums mt-1">
            {formatINRWithDecimals(totals.paidByCompany)}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-orange-50 border border-orange-200 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-orange-700">Total Parcels</p>
          <p className="text-lg sm:text-xl font-extrabold text-orange-700 font-mono tabular-nums mt-1">
            {totals.totalParcels.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-purple-50 border border-purple-200 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-purple-700">DB Total Paid</p>
          <p className="text-lg sm:text-xl font-extrabold text-purple-700 font-mono tabular-nums mt-1">
            {formatINRWithDecimals(totals.dbTotalPaid)}
          </p>
        </div>

        <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${
          totals.totalNetProfit >= 0
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-rose-50 border-rose-200'
        }`}>
          <p className={`text-[10px] font-bold uppercase ${
            totals.totalNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
          }`}>
            Total Net Profit
          </p>
          <p className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums mt-1 ${
            totals.totalNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
          }`}>
            {totals.totalNetProfit > 0
              ? `+${formatINRWithDecimals(totals.totalNetProfit)}`
              : formatINRWithDecimals(totals.totalNetProfit)}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50 border border-amber-200 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-amber-700">Total TDS (2%)</p>
          <p className="text-lg sm:text-xl font-extrabold text-amber-700 font-mono tabular-nums mt-1">
            {formatINRWithDecimals(totals.totalTds)}
          </p>
        </div>
      </div>

      {/* Saved Billing Cycles History Table */}
      <div className="rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#e6dcce] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm sm:text-base font-heading font-bold text-[#1a1208] dark:text-slate-100">
              Saved Billing Cycles History
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {filteredCycles.length} {filteredCycles.length === 1 ? 'cycle' : 'cycles'} recorded
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Billing Cycle</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#fcf9f2] text-slate-700 uppercase text-[10px] font-bold border-b border-[#e6dcce]">
              <tr>
                <th className="px-3 sm:px-4 py-3">Payment Date</th>
                <th className="px-3 sm:px-4 py-3">Billing Period</th>
                <th className="px-3 sm:px-4 py-3">Employees</th>
                <th className="px-3 sm:px-4 py-3">Company Parcels</th>
                <th className="px-3 sm:px-4 py-3">DB Parcels</th>
                <th className="px-3 sm:px-4 py-3">Missing Parcels</th>
                <th className="px-3 sm:px-4 py-3">Gross (With TDS)</th>
                <th className="px-3 sm:px-4 py-3">2% TDS</th>
                <th className="px-3 sm:px-4 py-3">Net Payment</th>
                <th className="px-3 sm:px-4 py-3">DB Paid Total</th>
                <th className="px-3 sm:px-4 py-3">Loss / Extra</th>
                <th className="px-3 sm:px-4 py-3">Net Profit</th>
                <th className="px-3 sm:px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {filteredCycles.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-12 text-center">
                    <Calculator className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
                    <p className="text-sm font-semibold text-[#1a1208] dark:text-slate-200">
                      {searchQuery.trim()
                        ? 'No billing cycles match your search.'
                        : 'No billing cycles saved yet.'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {searchQuery.trim()
                        ? 'Try a different billing period or payment date.'
                        : 'Click "Add Billing Cycle" to record your first Profit and Loss entry.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCycles.map(cycle => {
                  const missing = Number(cycle.missingParcels) || 0;
                  const lossExtra = Number(cycle.lossExtra) || 0;
                  const netProfit = Number(cycle.netProfit) || 0;

                  return (
                    <tr key={cycle.id} className="hover:bg-[#fbf7ee] dark:hover:bg-slate-800/40">
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-[#1a1208] dark:text-slate-200">
                        {cycle.paymentDate}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-semibold text-[#1a1208] dark:text-slate-200">
                        <div>{cycle.billingPeriod}</div>
                        {cycle.notes && (
                          <div className="text-[10px] font-normal text-slate-500 truncate max-w-[180px]" title={cycle.notes}>
                            {cycle.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {cycle.employees}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums font-semibold text-[#1a1208] dark:text-slate-200">
                        {Number(cycle.companyParcels).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {Number(cycle.dbParcels).toLocaleString('en-IN')}
                      </td>
                      <td className={`px-3 sm:px-4 py-2.5 font-mono tabular-nums font-bold ${
                        missing > 0
                          ? 'text-rose-700'
                          : missing < 0
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}>
                        {missing}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums font-semibold text-[#1a1208] dark:text-slate-100">
                        {formatINRWithDecimals(cycle.grossWithTds)}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums font-semibold text-amber-700">
                        {formatINRWithDecimals(cycle.tdsAmount)}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums font-bold text-blue-700">
                        {formatINRWithDecimals(cycle.netPayment)}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums font-semibold text-purple-700">
                        {formatINRWithDecimals(cycle.dbPaidTotal)}
                      </td>
                      <td className={`px-3 sm:px-4 py-2.5 font-mono tabular-nums font-semibold ${
                        lossExtra < 0
                          ? 'text-rose-700'
                          : lossExtra > 0
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}>
                        {lossExtra > 0 ? `+${formatINRWithDecimals(lossExtra)}` : formatINRWithDecimals(lossExtra)}
                      </td>
                      <td className={`px-3 sm:px-4 py-2.5 font-mono tabular-nums font-extrabold ${
                        netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {netProfit > 0
                          ? `+${formatINRWithDecimals(netProfit)}`
                          : formatINRWithDecimals(netProfit)}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(cycle)}
                            className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white border border-amber-200 transition-colors"
                            title="Edit billing cycle"
                            aria-label={`Edit ${cycle.billingPeriod}`}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCycle(cycle)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 transition-colors"
                            title="Delete billing cycle"
                            aria-label={`Delete ${cycle.billingPeriod}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Billing Cycle Modal */}
      <BillingCycleModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingCycle(null);
        }}
        editingCycle={editingCycle}
        reports={reports}
        users={users}
        adminUid={adminUid}
        onSave={handleSaveCycle}
      />
    </div>
  );
};
