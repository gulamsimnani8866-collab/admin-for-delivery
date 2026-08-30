import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { submitAdminPayment } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../services/calculationService';
import { CreditCard, Upload, CheckCircle2, AlertCircle, X, Image as ImageIcon, Calendar, Hash } from 'lucide-react';

interface ProcessPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSubmitted: () => void;
  partnerInfo: {
    uid: string;
    partnerName: string;
    partnerEmail: string;
    cycleId: string;
    cycleName: string;
    totalParcels: number;
    completedParcels: number;
    returnParcels: number;
    netEarnings: number;
    totalDays?: number;
    verifiedDays?: number;
    isAudited: boolean;
  } | null;
}

export const ProcessPayoutModal: React.FC<ProcessPayoutModalProps> = ({
  isOpen,
  onClose,
  onPaymentSubmitted,
  partnerInfo
}) => {
  const { adminProfile } = useAuth();
  
  // Format today's date as DD-MM-YYYY
  const getFormattedToday = (): string => {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentDate, setPaymentDate] = useState<string>(getFormattedToday());
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Bank Transfer' | 'Cash'>('UPI');
  const [transactionId, setTransactionId] = useState<string>('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (partnerInfo) {
      setPaidAmount(partnerInfo.netEarnings || 0);
      setPaymentDate(getFormattedToday());
      setPaymentMethod('UPI');
      setTransactionId('');
      setProofFile(null);
      setProofPreview(null);
      setErrorMsg('');
    }
  }, [partnerInfo]);

  if (!partnerInfo) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Screenshot file size exceeds 5MB limit.');
      return;
    }

    // Validate type (JPEG, PNG, WebP)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Invalid file format. Please upload JPEG, PNG, or WebP.');
      return;
    }

    setErrorMsg('');
    setProofFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setProofPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Screenshot file size exceeds 5MB limit.');
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Invalid file format. Please upload JPEG, PNG, or WebP.');
      return;
    }

    setErrorMsg('');
    setProofFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setProofPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeFile = () => {
    setProofFile(null);
    setProofPreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminProfile) {
      setErrorMsg('Admin session not found.');
      return;
    }

    if (!partnerInfo.isAudited) {
      setErrorMsg('Cannot submit payment: Cycle audit is incomplete. All days in the cycle must be verified first.');
      return;
    }

    if (paidAmount <= 0) {
      setErrorMsg('Paid Amount must be greater than 0.');
      return;
    }

    if ((paymentMethod === 'UPI' || paymentMethod === 'Bank Transfer') && !transactionId.trim()) {
      setErrorMsg('UTR / Transaction ID is required for UPI and Bank Transfer payments.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      await submitAdminPayment({
        uid: partnerInfo.uid,
        cycleId: partnerInfo.cycleId,
        paidAmount: Number(paidAmount),
        paymentDate,
        paymentMethod,
        transactionId: transactionId.trim() || `TXN_${Date.now()}`,
        proofFile: proofFile || undefined,
        adminId: adminProfile.uid
      });

      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'PAYMENT_STATUS_CHANGED',
        partnerInfo.uid,
        `${partnerInfo.partnerName} (${partnerInfo.cycleName})`,
        {
          cycleId: partnerInfo.cycleId,
          paidAmount,
          paymentDate,
          paymentMethod,
          transactionId
        }
      );

      onPaymentSubmitted();
      onClose();
    } catch (err: any) {
      console.error('Process Payout error:', err);
      setErrorMsg(err?.message || 'Failed to submit payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Process & Pay Delivery Partner"
      subtitle={`${partnerInfo.partnerName} • ${partnerInfo.cycleName}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Cycle & Earnings Summary Header Card */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-orange-400 font-mono font-bold">{partnerInfo.cycleName}</span>
              {partnerInfo.isAudited ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>AUDITED & VERIFIED</span>
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold">
                  PENDING AUDIT ({partnerInfo.verifiedDays || 0}/{partnerInfo.totalDays || 15} Days)
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Completed Parcels: <span className="text-slate-200 font-bold font-mono">{partnerInfo.completedParcels}</span> • Returned: <span className="text-rose-400 font-bold font-mono">{partnerInfo.returnParcels}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Net Earnings</p>
            <p className="text-xl font-black text-emerald-400 font-mono tabular-nums">{formatINR(partnerInfo.netEarnings)}</p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Paid Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Paid Amount (₹) <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">₹</span>
              <input
                type="number"
                value={paidAmount}
                onChange={e => setPaidAmount(Number(e.target.value))}
                placeholder="Enter paid amount"
                className="w-full pl-7 pr-3.5 py-2 rounded-xl glass-input text-xs font-mono font-bold text-emerald-400"
                required
              />
            </div>
          </div>

          {/* Payment Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Payment Date (DD-MM-YYYY) <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                placeholder="DD-MM-YYYY"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl glass-input text-xs font-mono text-slate-200"
                required
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Payment Method */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Payment Method <span className="text-rose-400">*</span>
            </label>
            <select
              value={paymentMethod}
              onChange={e => setPaymentMethod(e.target.value as 'UPI' | 'Bank Transfer' | 'Cash')}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            >
              <option value="UPI" className="bg-slate-900 text-slate-100">UPI (PhonePe / GPay / Paytm)</option>
              <option value="Bank Transfer" className="bg-slate-900 text-slate-100">Bank Transfer (NEFT / IMPS)</option>
              <option value="Cash" className="bg-slate-900 text-slate-100">Cash Payout</option>
            </select>
          </div>

          {/* UTR / Transaction ID */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              UTR / Transaction Ref ID {paymentMethod !== 'Cash' && <span className="text-rose-400">*</span>}
            </label>
            <div className="relative">
              <Hash className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={transactionId}
                onChange={e => setTransactionId(e.target.value)}
                placeholder={paymentMethod === 'Cash' ? 'Optional for Cash' : 'e.g. 123456789012'}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl glass-input text-xs font-mono text-slate-200 uppercase"
                required={paymentMethod !== 'Cash'}
              />
            </div>
          </div>
        </div>

        {/* Payment Proof Screenshot Dropzone */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Payment Proof Screenshot (JPEG, PNG, WebP - Max 5MB)
          </label>

          {proofPreview ? (
            <div className="relative p-2 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-between">
              <div className="flex items-center space-x-3 overflow-hidden">
                <img
                  src={proofPreview}
                  alt="Proof preview"
                  className="w-14 h-14 object-cover rounded-lg border border-slate-700 shrink-0"
                />
                <div className="truncate">
                  <p className="text-xs font-bold text-slate-200 truncate">{proofFile?.name}</p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {proofFile ? (proofFile.size / 1024 / 1024).toFixed(2) : 0} MB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={removeFile}
                className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 transition-colors"
                title="Remove screenshot"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="border-2 border-dashed border-slate-700 hover:border-emerald-500/50 rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-950/40"
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
                id="payment-proof-upload"
              />
              <label htmlFor="payment-proof-upload" className="cursor-pointer flex flex-col items-center">
                <Upload className="w-6 h-6 text-slate-400 mb-1" />
                <span className="text-xs font-bold text-slate-200">
                  Drag & Drop screenshot or <span className="text-emerald-400 underline">Browse</span>
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Supports JPEG, PNG, WebP (Max 5MB)</span>
              </label>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-800 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs shadow-glow-emerald transition-all"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <CreditCard className="w-4 h-4" />
            )}
            <span>Submit Payment & Mark Completed</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
