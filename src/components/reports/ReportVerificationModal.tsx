import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { DailyReport } from '../../types';
import { verifyReport, rejectReport } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import { formatINR } from '../../services/calculationService';
import { CheckCircle, XCircle, FileImage, ShieldCheck, AlertCircle } from 'lucide-react';

interface ReportVerificationModalProps {
  report: DailyReport | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdated: () => void;
}

export const ReportVerificationModal: React.FC<ReportVerificationModalProps> = ({
  report,
  isOpen,
  onClose,
  onStatusUpdated
}) => {
  const { adminProfile } = useAuth();
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!report) return null;

  const handleVerify = async () => {
    if (!adminProfile) return;
    setLoading(true);
    try {
      await verifyReport(report.id, report.userId, adminProfile.uid);
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'REPORT_VERIFIED',
        report.id,
        `${report.userName} (${report.date})`,
        { earnings: report.earnings, completedParcels: report.completedParcels }
      );
      onStatusUpdated();
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!adminProfile) return;
    setLoading(true);
    try {
      await rejectReport(report.id, report.userId, adminProfile.uid, rejectReason || 'Details mismatch or blurry screenshot proof.');
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'REPORT_REJECTED',
        report.id,
        `${report.userName} (${report.date})`,
        { reason: rejectReason }
      );
      onStatusUpdated();
      setIsRejecting(false);
      setRejectReason('');
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Verify Daily Delivery Report"
      subtitle={`Report ID: ${report.id} • Date: ${report.date}`}
      maxWidth="xl"
    >
      <div className="space-y-6">
        {/* User Summary Header */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/60 border border-slate-800">
          <div>
            <h4 className="font-bold text-slate-100">{report.userName}</h4>
            <p className="text-xs text-slate-400">{report.userEmail}</p>
          </div>
          <StatusBadge status={report.verificationStatus} />
        </div>

        {/* Parcel Metrics & Calculation Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800">
            <p className="text-[10px] text-slate-400 font-semibold uppercase">Total Parcels</p>
            <p className="text-lg font-bold text-slate-100 mt-1">{report.totalParcels}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <p className="text-[10px] text-emerald-400 font-semibold uppercase">Completed</p>
            <p className="text-lg font-bold text-emerald-400 mt-1">{report.completedParcels}</p>
          </div>
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
            <p className="text-[10px] text-rose-400 font-semibold uppercase">Returns</p>
            <p className="text-lg font-bold text-rose-400 mt-1">{report.returnParcels}</p>
          </div>
          <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
            <p className="text-[10px] text-cyan-400 font-semibold uppercase">Calculated Rate</p>
            <p className="text-lg font-bold text-cyan-400 mt-1">₹{report.appliedRate}/pc</p>
          </div>
        </div>

        {/* Calculated Earnings Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-cyan-500/10 to-indigo-500/10 border border-cyan-500/30 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Daily Earnings Verified Formula</p>
            <p className="text-xs text-slate-300 font-mono mt-0.5">
              {report.completedParcels} Completed × ₹{report.appliedRate} Rate
            </p>
          </div>
          <p className="text-2xl font-black text-cyan-400 tracking-tight">{formatINR(report.earnings)}</p>
        </div>

        {/* Uploaded Screenshot Proof Viewer */}
        <div>
          <h5 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
            <FileImage className="w-4 h-4 text-cyan-400" />
            <span>Uploaded Screenshot Proof</span>
          </h5>
          {report.screenshotUrl ? (
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-black max-h-64 flex items-center justify-center">
              <img
                src={report.screenshotUrl}
                alt="Delivery Report Proof"
                className="max-h-64 object-contain rounded-xl hover:scale-105 transition-transform duration-300"
              />
            </div>
          ) : (
            <div className="p-8 text-center rounded-xl bg-slate-950/40 border border-dashed border-slate-800 text-slate-500 text-xs">
              No screenshot image attached to this report.
            </div>
          )}
        </div>

        {/* Rejection Prompt */}
        {isRejecting ? (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-3">
            <label className="block text-xs font-bold text-rose-400">Rejection Reason</label>
            <textarea
              rows={2}
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Provide clear feedback on why this report is rejected..."
              className="w-full px-3 py-2 rounded-xl glass-input text-xs"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setIsRejecting(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={loading}
                className="px-4 py-1.5 rounded-lg bg-rose-500 text-slate-950 font-bold text-xs"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        ) : (
          /* Verification Actions */
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Admin status changes are logged to Audit Log.</span>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setIsRejecting(true)}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition-colors"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject</span>
              </button>
              <button
                onClick={handleVerify}
                disabled={loading}
                className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-glow-emerald transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                <span>VERIFY REPORT</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
