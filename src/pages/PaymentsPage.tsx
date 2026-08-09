import React, { useState } from 'react';
import { PaymentRecord, UserProfile, PaymentStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatINR } from '../services/calculationService';
import { PaymentStatusModal } from '../components/payments/PaymentStatusModal';
import { CreditCard, Edit, CheckCircle, Clock } from 'lucide-react';

interface PaymentsPageProps {
  payments: PaymentRecord[];
  users: UserProfile[];
  onRefresh: () => void;
  searchQuery: string;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  payments,
  users,
  onRefresh,
  searchQuery
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);

  const filteredPayments = payments.filter(p => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      !q ||
      p.userName.toLowerCase().includes(q) ||
      p.userEmail.toLowerCase().includes(q) ||
      p.periodKey.toLowerCase().includes(q) ||
      (p.paymentReference && p.paymentReference.toLowerCase().includes(q));

    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Header & Status Filter */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <span className="text-xs text-slate-600 font-medium whitespace-nowrap">Status:</span>
          <div className="flex bg-[#fbf7ee] border border-[#e6dcce] rounded-xl p-1 w-full sm:w-auto">
            {(['all', 'pending', 'approved', 'paid'] as const).map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`flex-1 sm:flex-none px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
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

        <div className="text-xs text-slate-600 font-semibold font-mono tabular-nums">
          Payment Records: <span className="text-orange-600 font-bold">{filteredPayments.length}</span>
        </div>
      </div>

      {/* Payment Records Master Grid */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#fcf9f2] border-b border-[#e6dcce] text-slate-700 uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="px-3 sm:px-4 py-3">Partner</th>
                <th className="px-3 sm:px-4 py-3">Reporting Period</th>
                <th className="px-3 sm:px-4 py-3">Parcels</th>
                <th className="px-3 sm:px-4 py-3">Total Earnings</th>
                <th className="px-3 sm:px-4 py-3">Status</th>
                <th className="px-3 sm:px-4 py-3">Payment Date</th>
                <th className="px-3 sm:px-4 py-3">Reference</th>
                <th className="px-3 sm:px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No payment records match the selected status filter.
                  </td>
                </tr>
              ) : (
                filteredPayments.map(p => (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 sm:px-4 py-2.5 font-bold text-slate-100">
                      <p className="truncate max-w-[150px] sm:max-w-none">{p.userName}</p>
                      <p className="text-[10px] text-slate-400 font-mono font-normal truncate max-w-[150px] sm:max-w-none">{p.userEmail}</p>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 font-mono text-orange-400 font-semibold">{p.periodName}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-slate-200">{p.completedParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-emerald-400 text-sm">{formatINR(p.totalEarnings)}</td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-400 font-mono tabular-nums">
                      {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 font-mono text-slate-300">
                      {p.paymentReference || '-'}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-right">
                      <button
                        onClick={() => setSelectedPayment(p)}
                        className="px-2.5 py-1 rounded-xl bg-slate-800 text-orange-400 hover:bg-orange-500 hover:text-slate-950 font-bold text-xs flex items-center space-x-1 transition-colors ml-auto"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Status</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Status Modal */}
      <PaymentStatusModal
        payment={selectedPayment}
        isOpen={!!selectedPayment}
        onClose={() => setSelectedPayment(null)}
        onPaymentUpdated={onRefresh}
      />
    </div>
  );
};
