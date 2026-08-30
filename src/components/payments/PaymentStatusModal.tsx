import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { PaymentRecord, PaymentStatus } from '../../types';
import { updatePaymentStatus } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../services/calculationService';
import { CreditCard, Save } from 'lucide-react';

interface PaymentStatusModalProps {
  payment: PaymentRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onPaymentUpdated: () => void;
}

export const PaymentStatusModal: React.FC<PaymentStatusModalProps> = ({
  payment,
  isOpen,
  onClose,
  onPaymentUpdated
}) => {
  const { adminProfile } = useAuth();
  const [status, setStatus] = useState<PaymentStatus>('pending');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI Direct');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (payment) {
      const st = payment.status === 'completed' ? 'paid' : (payment.status || 'pending');
      setStatus(st as PaymentStatus);
      setPaymentReference(payment.paymentReference || '');
      setPaymentMethod(payment.paymentMethod || 'UPI Direct');
      setNotes(payment.notes || '');
    }
  }, [payment]);

  if (!payment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminProfile) return;

    setLoading(true);

    const updates: Partial<PaymentRecord> = {
      status,
      paymentReference,
      paymentMethod,
      notes,
      paymentDate: status === 'paid' ? new Date().toISOString() : payment.paymentDate
    };

    try {
      await updatePaymentStatus(payment.id, payment.userId, payment.periodKey, updates, adminProfile.uid);
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'PAYMENT_STATUS_CHANGED',
        payment.id,
        `${payment.userName} (${payment.periodName})`,
        { oldStatus: payment.status, newStatus: status, reference: paymentReference }
      );
      onPaymentUpdated();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Payment Record & Status"
      subtitle={`${payment.userName} • ${payment.periodName}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Earnings Card Summary */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex justify-between items-center">
          <div>
            <p className="text-xs text-slate-400">Total Period Earnings</p>
            <p className="text-[11px] text-slate-500 font-mono mt-0.5">{payment.completedParcels} Parcels Completed</p>
          </div>
          <p className="text-xl font-bold text-emerald-400">{formatINR(payment.totalEarnings)}</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Payment Status</label>
          <select
            value={status}
            onChange={e => setStatus(e.target.value as PaymentStatus)}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          >
            <option value="pending" className="bg-slate-900 text-slate-100">Pending (Awaiting Approval)</option>
            <option value="approved" className="bg-slate-900 text-slate-100">Approved (Ready for Payout)</option>
            <option value="paid" className="bg-slate-900 text-slate-100">Paid (Funds Dispatched)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Payment Method</label>
            <input
              type="text"
              value={paymentMethod}
              onChange={e => setPaymentMethod(e.target.value)}
              placeholder="e.g. Bank Transfer (UPI)"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Transaction Reference / UTR</label>
            <input
              type="text"
              value={paymentReference}
              onChange={e => setPaymentReference(e.target.value)}
              placeholder="e.g. UPI/62198421098/PAYOUT"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Admin Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Add internal transaction memo..."
            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-glow-emerald transition-colors"
          >
            <CreditCard className="w-4 h-4" />
            <span>Update Payment Record</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
