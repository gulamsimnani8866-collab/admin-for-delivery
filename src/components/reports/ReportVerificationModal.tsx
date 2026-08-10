import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { DailyReport } from '../../types';
import { verifyReport, rejectReport } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import { formatINR } from '../../services/calculationService';
import { CheckCircle, XCircle, FileImage, ShieldCheck, Calendar } from 'lucide-react';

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
      subtitle={`Report ID: ${report.id}`}
      maxWidth="xl"
    >
      <div className="space-y-4 sm:space-y-6">
        {/* User Summary Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:p-4 rounded-xl bg-[#fbf7ee] border border-[#e6dcce] gap-2.5 sm:gap-3">
          <div>
            <h4 className="font-bold text-slate-900 text-sm sm:text-base">{report.userName}</h4>
            <p className="text-[11px] sm:text-xs text-slate-600 font-mono mt-0.5">{report.userEmail}</p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-orange-100 border border-orange-300 text-orange-800 font-mono text-[11px] sm:text-xs font-bold shadow-xs">
              <Calendar className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span>{report.date}</span>
            </span>
            <StatusBadge status={report.verificationStatus} size="sm" />
          </div>
        </div>

        {/* Parcel Metrics Breakdown */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          <div className="p-2.5 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-slate-600 font-bold uppercase tracking-wider">Total</p>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5 sm:mt-1 tabular-nums">{report.totalParcels}</p>
          </div>
          <div className="p-2.5 sm:p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-emerald-800 font-bold uppercase tracking-wider">Completed</p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 mt-0.5 sm:mt-1 tabular-nums">{report.completedParcels}</p>
          </div>
          <div className="p-2.5 sm:p-3.5 rounded-xl bg-rose-50/80 border border-rose-200/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-rose-800 font-bold uppercase tracking-wider">Returns</p>
            <p className="text-xl sm:text-2xl font-black text-rose-600 mt-0.5 sm:mt-1 tabular-nums">{report.returnParcels}</p>
          </div>
        </div>

        {/* Calculated Earnings Banner */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-orange-300/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-700 font-semibold truncate">Daily Earnings Verified Formula</p>
            <p className="text-[11px] sm:text-xs text-slate-600 font-mono mt-0.5 truncate">
              {report.completedParcels} Completed × ₹{report.appliedRate} Rate
            </p>
          </div>
          <p className="text-xl sm:text-2xl font-black text-orange-600 tracking-tight tabular-nums shrink-0">{formatINR(report.earnings)}</p>
        </div>

        {/* Uploaded Screenshot Proof Viewer */}
        <div>
          <h5 className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
            <FileImage className="w-4 h-4 text-orange-500 shrink-0" />
            <span>Uploaded Screenshot Proof</span>
          </h5>
          {report.screenshotUrl ? (
            <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-950 max-h-56 sm:max-h-64 flex items-center justify-center">
              <img
                src={report.screenshotUrl}
                alt="Delivery Report Proof"
                className="max-h-56 sm:max-h-64 object-contain rounded-xl hover:scale-105 transition-transform duration-300"
              />
            </div>
          ) : (
            <div className="p-6 sm:p-8 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 text-slate-500 text-xs font-medium">
              No screenshot image attached to this report.
            </div>
          )}
        </div>

        {/* Rejection Prompt */}
        {isRejecting ? (
          <div className="p-3.5 sm:p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
            <label className="block text-xs font-bold text-rose-700">Rejection Reason</label>
            <textarea
              rows={2}
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Provide clear feedback on why this report is rejected..."
              className="w-full px-3 py-2 rounded-xl glass-input text-xs text-slate-900 border-rose-300 focus:border-rose-500"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setIsRejecting(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={loading}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-colors"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        ) : (
          /* Verification Actions */
          <div className="pt-3.5 sm:pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="text-[11px] text-slate-600 flex items-center justify-center sm:justify-start gap-1 font-medium text-center sm:text-left">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Admin status changes are logged to Audit Log.</span>
            </div>
            <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-2 sm:space-x-3">
              <button
                onClick={() => setIsRejecting(true)}
                className="flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Reject</span>
              </button>
              <button
                onClick={handleVerify}
                disabled={loading}
                className="flex items-center space-x-1.5 px-4 sm:px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>VERIFY REPORT</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
