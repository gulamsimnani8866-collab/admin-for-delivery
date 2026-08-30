import React, { useState } from 'react';
import { PaymentRecord, UserProfile, DailyReport, PaymentStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatINR, getPeriodDateRange } from '../services/calculationService';
import { ProcessPayoutModal } from '../components/payments/ProcessPayoutModal';
import { PaymentStatusModal } from '../components/payments/PaymentStatusModal';
import {
  CreditCard,
  Edit,
  CheckCircle2,
  Clock,
  Search,
  Eye,
  X,
  ExternalLink,
  ShieldCheck,
  Filter,
  Calendar,
  Image as ImageIcon,
  DollarSign,
  LayoutGrid,
  List,
  Lock
} from 'lucide-react';

interface PaymentsPageProps {
  payments: PaymentRecord[];
  users: UserProfile[];
  reports?: DailyReport[];
  onRefresh: () => void;
  searchQuery: string;
}

export interface CycleCardData {
  uid: string;
  partnerName: string;
  partnerEmail: string;
  cycleId: string;
  cycleName: string;
  periodKey: string;
  totalParcels: number;
  completedParcels: number;
  returnParcels: number;
  netEarnings: number;
  totalDays: number;
  submittedDays: number;
  verifiedDays: number;
  isAudited: boolean;
  payment?: PaymentRecord | null;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  payments = [],
  users = [],
  reports = [],
  onRefresh,
  searchQuery
}) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(8); // August
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedCycleFilter, setSelectedCycleFilter] = useState<'all' | 'P1' | 'P2'>('all');
  const [auditFilter, setAuditFilter] = useState<'verified_only' | 'all'>('verified_only');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Modal states
  const [selectedPartnerForPayout, setSelectedPartnerForPayout] = useState<CycleCardData | null>(null);
  const [selectedPaymentForEdit, setSelectedPaymentForEdit] = useState<PaymentRecord | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  const monthStr = String(selectedMonth).padStart(2, '0');
  const period1Key = `${selectedYear}-${monthStr}-P1`;
  const period2Key = `${selectedYear}-${monthStr}-P2`;

  const dateRangeP1 = getPeriodDateRange(period1Key);
  const dateRangeP2 = getPeriodDateRange(period2Key);

  const monthName = new Date(selectedYear, selectedMonth - 1, 1).toLocaleString('default', { month: 'long' }).toUpperCase();

  // Helper to build cycle card data for a user and periodKey
  const buildCycleData = (u: UserProfile, periodKey: string, cycleLabel: string): CycleCardData => {
    const range = getPeriodDateRange(periodKey);

    const userReports = reports.filter(r => {
      if (!u.uid || r.userId !== u.uid) return false;
      return r.date >= range.startDate && r.date <= range.endDate;
    });

    const completedParcels = userReports.reduce((a, b) => a + (b.completedParcels || 0), 0);
    const returnParcels = userReports.reduce((a, b) => a + (b.returnParcels || 0), 0);
    const totalParcels = userReports.reduce((a, b) => a + (b.totalParcels || (b.completedParcels + b.returnParcels) || 0), 0);
    const netEarnings = userReports.reduce((a, b) => a + (b.earnings || 0), 0);

    const submittedDays = userReports.length;
    const verifiedDays = userReports.filter(r => r.verificationStatus === 'verified').length;

    // 100% daily report verification check across total cycle days
    const isAudited = range.totalDays > 0 && verifiedDays === range.totalDays;

    // Match payment record by userId and periodKey / cycleId
    const paymentRec = payments.find(p => {
      const matchUser = p.userId === u.uid;
      const matchPeriod = p.periodKey === periodKey || p.periodKey === `cycle_${selectedYear}_${monthStr}_${range.periodNum === 1 ? 'A' : 'B'}`;
      return matchUser && matchPeriod;
    }) || null;

    return {
      uid: u.uid,
      partnerName: u.name || `Partner (${u.uid.substring(0, 6)})`,
      partnerEmail: u.email || '',
      cycleId: `cycle_${selectedYear}_${monthStr}_${range.periodNum === 1 ? 'A' : 'B'}`,
      cycleName: cycleLabel,
      periodKey,
      totalParcels,
      completedParcels,
      returnParcels,
      netEarnings,
      totalDays: range.totalDays,
      submittedDays,
      verifiedDays,
      isAudited,
      payment: paymentRec
    };
  };

  // Compute all cycle cards
  const allCycleCards: CycleCardData[] = [];
  users.forEach(u => {
    if (selectedCycleFilter === 'all' || selectedCycleFilter === 'P1') {
      allCycleCards.push(buildCycleData(u, period1Key, `CYCLE A - ${monthName} ${selectedYear}`));
    }
    if (selectedCycleFilter === 'all' || selectedCycleFilter === 'P2') {
      allCycleCards.push(buildCycleData(u, period2Key, `CYCLE B - ${monthName} ${selectedYear}`));
    }
  });

  // Filter cards by status, audit status, and search query
  const filteredCycleCards = allCycleCards.filter(card => {
    const isCompleted = card.payment && (card.payment.status === 'paid' || card.payment.status === 'completed' || card.payment.paymentStatus === 'completed');

    // Default 'verified_only': hide unverified cycles that are not completed
    if (auditFilter === 'verified_only' && !card.isAudited && !isCompleted) {
      return false;
    }

    if (statusFilter === 'pending' && isCompleted) return false;
    if (statusFilter === 'completed' && !isCompleted) return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;

    return (
      card.partnerName.toLowerCase().includes(q) ||
      card.partnerEmail.toLowerCase().includes(q) ||
      card.cycleName.toLowerCase().includes(q) ||
      (card.payment?.transactionId && card.payment.transactionId.toLowerCase().includes(q)) ||
      (card.payment?.paymentReference && card.payment.paymentReference.toLowerCase().includes(q))
    );
  });

  // Filter master payment table records
  const filteredPayments = payments.filter(p => {
    const st = p.paymentStatus || p.status || 'pending';
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'completed' ? (st === 'completed' || st === 'paid') : (st === 'pending' || st === 'processing'));

    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      p.userName.toLowerCase().includes(q) ||
      p.userEmail.toLowerCase().includes(q) ||
      p.periodKey.toLowerCase().includes(q) ||
      (p.transactionId && p.transactionId.toLowerCase().includes(q)) ||
      (p.paymentReference && p.paymentReference.toLowerCase().includes(q));

    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Top Controls Header */}
      <div className="p-4 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Month, Year & Cycle Selectors */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-0.5">Billing Month</label>
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold"
            >
              {[
                { m: 1, name: 'Jan' }, { m: 2, name: 'Feb' }, { m: 3, name: 'Mar' }, { m: 4, name: 'Apr' },
                { m: 5, name: 'May' }, { m: 6, name: 'Jun' }, { m: 7, name: 'Jul' }, { m: 8, name: 'Aug' },
                { m: 9, name: 'Sep' }, { m: 10, name: 'Oct' }, { m: 11, name: 'Nov' }, { m: 12, name: 'Dec' }
              ].map(item => (
                <option key={item.m} value={item.m} className="bg-white text-slate-900">{item.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-0.5">Year</label>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl glass-input text-xs font-mono font-semibold"
            >
              <option value={2026} className="bg-white text-slate-900">2026</option>
              <option value={2025} className="bg-white text-slate-900">2025</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-0.5">Cycle Window</label>
            <select
              value={selectedCycleFilter}
              onChange={e => setSelectedCycleFilter(e.target.value as 'all' | 'P1' | 'P2')}
              className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold"
            >
              <option value="all" className="bg-white text-slate-900">All Cycles (Cycle A & B)</option>
              <option value="P1" className="bg-white text-slate-900">Cycle A (1st - 15th)</option>
              <option value="P2" className="bg-white text-slate-900">Cycle B (16th - End)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-0.5">Audit Filter</label>
            <select
              value={auditFilter}
              onChange={e => setAuditFilter(e.target.value as 'verified_only' | 'all')}
              className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold"
            >
              <option value="verified_only" className="bg-white text-slate-900">Verified Cycles Only (Ready to Pay)</option>
              <option value="all" className="bg-white text-slate-900">Show All (Including Pending Audit)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-0.5">Payout Status</label>
            <div className="flex bg-[#fbf7ee] border border-[#e6dcce] rounded-xl p-0.5">
              {(['all', 'pending', 'completed'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                    statusFilter === st
                      ? 'bg-emerald-600 text-white font-bold shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* View Mode Switcher & Summary Count */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-between md:justify-end">
          <div className="text-xs text-slate-600 font-semibold font-mono tabular-nums">
            Active Cycle Cards: <span className="text-orange-600 font-bold">{filteredCycleCards.length}</span>
          </div>

          <div className="flex bg-[#fbf7ee] border border-[#e6dcce] rounded-xl p-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all ${
                viewMode === 'cards' ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Cycle Summary Cards View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all ${
                viewMode === 'table' ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Payment Ledger Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: CYCLE SUMMARY CARDS (SECTION 4 UI REQUIREMENT) */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCycleCards.length === 0 ? (
            <div className="col-span-full p-12 text-center rounded-2xl bg-white border border-[#e6dcce] glass-card text-slate-500 space-y-2">
              <CreditCard className="w-12 h-12 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No payout cycle cards match the selected filters.</p>
              <p className="text-xs text-slate-500">Try adjusting the month, cycle window, or search query.</p>
            </div>
          ) : (
            filteredCycleCards.map(card => {
              const isCompleted =
                card.payment &&
                (card.payment.status === 'paid' || card.payment.status === 'completed' || card.payment.paymentStatus === 'completed');

              const proofUrl = card.payment?.paymentProofUrl || card.payment?.paymentReference;
              const paidAmt = card.payment?.paidAmount || card.payment?.totalEarnings || card.netEarnings;
              const paymentDate = card.payment?.paymentDate || '-';
              const utrId = card.payment?.transactionId || card.payment?.paymentReference || '-';
              const method = card.payment?.paymentMethod || 'UPI';

              return (
                <div
                  key={`${card.uid}_${card.periodKey}`}
                  className={`rounded-2xl border glass-card shadow-sm transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                    isCompleted
                      ? 'bg-gradient-to-br from-white via-emerald-50/20 to-white border-emerald-200 hover:border-emerald-300'
                      : 'bg-white border-[#e6dcce] hover:border-orange-300'
                  }`}
                >
                  {/* Card Header */}
                  <div className="p-5 border-b border-[#f0e8dc]">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="px-2.5 py-1 rounded-lg bg-orange-100/70 text-orange-800 font-mono font-bold text-[11px] uppercase tracking-wider">
                        {card.cycleName}
                      </span>

                      {/* Audit Status Badge */}
                      {card.isAudited ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-extrabold flex items-center space-x-1 shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>AUDITED & VERIFIED</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold shrink-0">
                          PENDING AUDIT ({card.verifiedDays}/{card.totalDays} Days)
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-[#1a1208] truncate">{card.partnerName}</h3>
                    <p className="text-xs text-slate-500 font-mono truncate">{card.partnerEmail}</p>
                  </div>

                  {/* Card Metrics Section */}
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#fcf9f2] border border-[#e6dcce]">
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase">Completed Parcels</p>
                        <p className="text-lg font-black text-[#1a1208] font-mono tabular-nums">{card.completedParcels}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase">Returned Parcels</p>
                        <p className="text-lg font-black text-rose-600 font-mono tabular-nums">{card.returnParcels}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                      <div>
                        <p className="text-[10px] text-emerald-800 font-bold uppercase">Calculated Net Earnings</p>
                        <p className="text-[11px] text-emerald-700 font-medium">Auto-calculated from daily logs</p>
                      </div>
                      <p className="text-xl font-black text-emerald-700 font-mono tabular-nums">
                        {formatINR(card.netEarnings)}
                      </p>
                    </div>

                    {/* COMPLETED PAYMENT DETAILS DISPLAY */}
                    {isCompleted && (
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 text-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold flex items-center space-x-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PAYMENT COMPLETED</span>
                          </span>
                          <span className="text-xs font-mono font-bold text-emerald-400">{formatINR(paidAmt)}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-300 pt-1 border-t border-slate-800">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Date:</span>
                            <span className="font-bold">{paymentDate}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Method:</span>
                            <span className="font-bold text-orange-400">{method}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-slate-400 block text-[10px]">UTR / Ref ID:</span>
                            <span className="font-bold text-slate-100 truncate block">{utrId}</span>
                          </div>
                        </div>

                        {/* Payment Proof Preview Button */}
                        {proofUrl && proofUrl.startsWith('http') && (
                          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <img
                                src={proofUrl}
                                alt="Proof thumbnail"
                                className="w-8 h-8 object-cover rounded-md border border-slate-700 cursor-pointer"
                                onClick={() => setLightboxImageUrl(proofUrl)}
                              />
                              <span className="text-[11px] text-slate-400">Payment Proof Screenshot</span>
                            </div>
                            <button
                              onClick={() => setLightboxImageUrl(proofUrl)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-orange-400 font-bold text-xs flex items-center space-x-1 transition-colors"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>View Screenshot</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Action Footer */}
                  <div className="p-5 border-t border-[#f0e8dc] bg-[#fdfbf7] flex items-center justify-end">
                    {isCompleted ? (
                      <button
                        onClick={() => setSelectedPartnerForPayout(card)}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-orange-400 font-bold text-xs flex items-center justify-center space-x-2 transition-colors border border-slate-700"
                      >
                        <Edit className="w-4 h-4" />
                        <span>Update Payout Details</span>
                      </button>
                    ) : card.isAudited ? (
                      <button
                        onClick={() => setSelectedPartnerForPayout(card)}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-md shadow-emerald-600/20 transition-all"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Process & Pay Delivery Boy</span>
                      </button>
                    ) : (
                      <button
                        disabled
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-200 text-slate-500 border border-slate-300 font-bold text-xs flex items-center justify-center space-x-2 cursor-not-allowed opacity-80"
                        title={`Payout locked: ${card.verifiedDays}/${card.totalDays} days verified. All ${card.totalDays} cycle days must be verified before payment.`}
                      >
                        <Lock className="w-4 h-4 text-slate-500" />
                        <span>Payout Locked ({card.verifiedDays}/{card.totalDays} Days Verified)</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW MODE 2: PAYMENT LEDGER TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-[#fcf9f2] border-b border-[#e6dcce] text-slate-700 uppercase font-bold text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">Partner</th>
                  <th className="px-4 py-3">Reporting Period</th>
                  <th className="px-4 py-3">Completed Parcels</th>
                  <th className="px-4 py-3">Total Earnings</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment Date</th>
                  <th className="px-4 py-3">UTR / Ref ID</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6dcce]">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No payment records match the selected status filter.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map(p => {
                    const st = p.paymentStatus || p.status || 'pending';
                    const isCompleted = st === 'completed' || st === 'paid';
                    const proofUrl = p.paymentProofUrl || p.paymentReference;

                    return (
                      <tr key={p.id} className="hover:bg-[#fbf7ee] transition-colors">
                        <td className="px-4 py-3 font-bold text-[#1a1208]">
                          <p className="truncate max-w-[160px]">{p.userName}</p>
                          <p className="text-[10px] text-slate-500 font-mono font-normal truncate max-w-[160px]">{p.userEmail}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-orange-600 font-semibold">{p.periodName}</td>
                        <td className="px-4 py-3 font-bold font-mono tabular-nums text-slate-800">{p.completedParcels}</td>
                        <td className="px-4 py-3 font-bold font-mono tabular-nums text-emerald-600 text-sm">{formatINR(p.paidAmount || p.totalEarnings)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={st} />
                        </td>
                        <td className="px-4 py-3 text-slate-600 font-mono tabular-nums">
                          {p.paymentDate ? p.paymentDate : '-'}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700">
                          {p.transactionId || p.paymentReference || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            {proofUrl && proofUrl.startsWith('http') && (
                              <button
                                onClick={() => setLightboxImageUrl(proofUrl)}
                                className="p-1.5 rounded-lg bg-orange-100 text-orange-700 hover:bg-orange-200 transition-colors"
                                title="View Screenshot"
                              >
                                <ImageIcon className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => setSelectedPaymentForEdit(p)}
                              className="px-2.5 py-1 rounded-xl bg-slate-800 text-orange-400 hover:bg-orange-500 hover:text-slate-950 font-bold text-xs flex items-center space-x-1 transition-colors"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>Status</span>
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
      )}

      {/* PROCESS PAYOUT MODAL (NEW PRD REQUIREMENT) */}
      <ProcessPayoutModal
        isOpen={!!selectedPartnerForPayout}
        onClose={() => setSelectedPartnerForPayout(null)}
        onPaymentSubmitted={onRefresh}
        partnerInfo={selectedPartnerForPayout}
      />

      {/* LEGACY / QUICK EDIT STATUS MODAL */}
      <PaymentStatusModal
        payment={selectedPaymentForEdit}
        isOpen={!!selectedPaymentForEdit}
        onClose={() => setSelectedPaymentForEdit(null)}
        onPaymentUpdated={onRefresh}
      />

      {/* SCREENSHOT LIGHTBOX VIEWER */}
      {lightboxImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImageUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center space-x-2">
                <ImageIcon className="w-4 h-4 text-orange-400" />
                <span>Payment Proof Screenshot Preview</span>
              </span>
              <div className="flex items-center space-x-2">
                <a
                  href={lightboxImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                  title="Open in new tab"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setLightboxImageUrl(null)}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center max-h-[80vh] overflow-auto">
              <img
                src={lightboxImageUrl}
                alt="Payment Proof"
                className="max-w-full max-h-[75vh] object-contain rounded-xl border border-slate-800"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
