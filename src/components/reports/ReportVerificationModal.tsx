import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { DailyReport } from '../../types';
import { verifyReport, rejectReport } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import { formatINR } from '../../services/calculationService';
import {
  CheckCircle,
  XCircle,
  FileImage,
  ShieldCheck,
  Calendar,
  Maximize2,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X
} from 'lucide-react';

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
  const [isFullscreenZoom, setIsFullscreenZoom] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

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
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Verify Daily Delivery Report"
        subtitle={`Report ID: ${report.id}`}
        maxWidth="2xl"
      >
        <div className="space-y-4 sm:space-y-5">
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
            <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200 shadow-xs">
              <p className="text-[10px] sm:text-[11px] text-slate-600 font-bold uppercase tracking-wider">Total</p>
              <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5 sm:mt-1 tabular-nums">{report.totalParcels}</p>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 shadow-xs">
              <p className="text-[10px] sm:text-[11px] text-emerald-800 font-bold uppercase tracking-wider">Completed</p>
              <p className="text-xl sm:text-2xl font-black text-emerald-600 mt-0.5 sm:mt-1 tabular-nums">{report.completedParcels}</p>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-rose-50/80 border border-rose-200/80 shadow-xs">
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

          {/* Uploaded Screenshot Proof Viewer with Smartphone Device Frame */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 bg-slate-100 p-2 sm:p-2.5 rounded-xl border border-slate-200">
              <h5 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <FileImage className="w-4 h-4 text-orange-500 shrink-0" />
                <span>Uploaded Screenshot Proof</span>
              </h5>

              {report.screenshotUrl && (
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Interactive Zoom Controls */}
                  <div className="flex items-center bg-white rounded-lg border border-slate-300 p-0.5 shadow-xs">
                    <button
                      type="button"
                      onClick={() => setZoomScale(prev => Math.max(0.8, prev - 0.2))}
                      className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 text-[10px] font-bold font-mono text-slate-700 select-none">
                      {Math.round(zoomScale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomScale(prev => Math.min(3, prev + 0.25))}
                      className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                      title="Zoom In"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    {zoomScale !== 1 && (
                      <button
                        type="button"
                        onClick={() => setZoomScale(1)}
                        className="p-1 text-orange-600 hover:bg-orange-50 rounded transition-colors border-l border-slate-200 ml-0.5"
                        title="Reset Zoom"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsFullscreenZoom(true)}
                    className="px-2.5 py-1 rounded-lg bg-orange-500 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-orange-600 transition-colors shadow-xs"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Full Screen</span>
                  </button>

                  <a
                    href={report.screenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-white text-slate-700 hover:bg-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors border border-slate-300"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Link</span>
                  </a>
                </div>
              )}
            </div>

            {report.screenshotUrl ? (
              <div className="w-full max-w-sm sm:max-w-md mx-auto">
                {/* Smartphone Device Frame */}
                <div className="relative rounded-[2rem] border-[5px] border-slate-800 bg-slate-900 shadow-2xl p-2 overflow-hidden">
                  {/* Speaker Notch */}
                  <div className="w-20 h-2.5 bg-slate-800 rounded-b-xl mx-auto mb-2 opacity-90" />

                  {/* Scrollable Viewport Frame */}
                  <div
                    onClick={() => setIsFullscreenZoom(true)}
                    className="overflow-auto max-h-[440px] sm:max-h-[500px] flex items-start justify-center rounded-xl bg-white p-1 cursor-pointer group"
                  >
                    <img
                      src={report.screenshotUrl}
                      alt="Delivery Report Proof Screenshot"
                      style={{ transform: `scale(${zoomScale})`, transformOrigin: 'top center' }}
                      className="max-w-full w-auto object-contain transition-transform duration-200 rounded-lg shadow-sm"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 sm:p-10 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-slate-500 text-xs font-medium">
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

      {/* FULLSCREEN LIGHTBOX ZOOM MODAL */}
      {isFullscreenZoom && report.screenshotUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 animate-fadeIn">
          {/* Header toolbar */}
          <div className="w-full max-w-5xl flex items-center justify-between text-white pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-100">
                {report.userName} — Delivery Proof Screenshot
              </h3>
              <p className="text-xs text-slate-400 font-mono">Date: {report.date} • {report.completedParcels} Parcels</p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={report.screenshotUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Original Image</span>
              </a>
              <button
                type="button"
                onClick={() => setIsFullscreenZoom(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white transition-colors"
                title="Close Fullscreen"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Fullscreen Image Canvas */}
          <div className="w-full flex-1 flex items-center justify-center my-4 overflow-auto">
            <img
              src={report.screenshotUrl}
              alt="Full Resolution Proof Screenshot"
              className="max-h-[82vh] max-w-[92vw] w-auto object-contain rounded-2xl shadow-2xl border border-slate-700 bg-slate-900"
            />
          </div>

          {/* Footer controls hint */}
          <div className="text-center text-xs text-slate-400 font-medium">
            Click outside or press <span className="px-2 py-0.5 rounded bg-slate-800 text-white font-mono font-bold">X</span> to exit full screen inspection.
          </div>
        </div>
      )}
    </>
  );
};
