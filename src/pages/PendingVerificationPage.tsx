import React, { useState } from 'react';
import { DailyReport, UserProfile } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatINR, isAbsentReport } from '../services/calculationService';
import { ReportVerificationModal } from '../components/reports/ReportVerificationModal';
import { CheckCircle2, Clock, Eye } from 'lucide-react';

interface PendingVerificationPageProps {
  reports: DailyReport[];
  users: UserProfile[];
  onRefresh: () => void;
}

export const PendingVerificationPage: React.FC<PendingVerificationPageProps> = ({
  reports,
  onRefresh
}) => {
  // Absent reports (0 total, 0 completed, 0 returns) are auto-verified and excluded from the manual queue
  const pendingReports = reports.filter(
    r => r.verificationStatus === 'pending' && !isAbsentReport(r)
  );
  const [selectedReport, setSelectedReport] = useState<DailyReport | null>(null);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Banner */}
      <div className="p-4 sm:p-5 rounded-xl bg-amber-50 border border-amber-200 glass-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 sm:p-3 rounded-xl bg-amber-100 text-amber-700 shrink-0">
            <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-heading font-bold text-amber-950">Pending Verification Action Queue</h3>
            <p className="text-[11px] sm:text-xs text-amber-800 mt-0.5">
              Review parcel completion metrics and proof screenshots before approving earnings. Absent days (0 parcels) are automatically verified.
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-orange-500 text-white font-bold text-xs font-mono tabular-nums shrink-0 self-start sm:self-auto shadow-sm">
          {pendingReports.length} {pendingReports.length === 1 ? 'Report' : 'Reports'} Outstanding
        </span>
      </div>

      {/* Grid of Pending Verification Cards */}
      {pendingReports.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm">
          <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-emerald-600 mx-auto mb-3" />
          <h4 className="text-base sm:text-lg font-heading font-bold text-[#1a1208] dark:text-slate-100">Queue Clear! All Reports Verified</h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            There are currently no daily reports requiring admin verification.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {pendingReports.map(report => (
            <div
              key={report.id}
              className="p-4 sm:p-5 rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm hover:border-orange-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0 pr-2">
                    <h4 className="font-bold text-[#1a1208] dark:text-slate-100 truncate">{report.userName}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">{report.date}</p>
                  </div>
                  <StatusBadge status="pending" />
                </div>

                <div className="grid grid-cols-3 gap-2 my-3 sm:my-4 text-center">
                  <div className="p-2 rounded-lg bg-[#fcf9f2] border border-[#e6dcce]">
                    <p className="text-[10px] text-slate-600 font-bold">Total</p>
                    <p className="font-bold text-[#1a1208] font-mono tabular-nums">{report.totalParcels}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-[10px] text-emerald-700 font-bold">Completed</p>
                    <p className="font-bold text-emerald-700 font-mono tabular-nums">{report.completedParcels}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-rose-50 border border-rose-200">
                    <p className="text-[10px] text-rose-700 font-bold">Returns</p>
                    <p className="font-bold text-rose-700 font-mono tabular-nums">{report.returnParcels}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs py-2 px-3 rounded-xl bg-[#fcf9f2] border border-[#e6dcce]">
                  <span className="text-slate-600 font-mono text-[11px]">Rate: ₹{report.appliedRate}</span>
                  <span className="font-bold text-orange-700 font-mono tabular-nums">{formatINR(report.earnings)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReport(report)}
                className="mt-3.5 w-full py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-sm transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>Inspect Proof & Verify</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Verification Dialog */}
      <ReportVerificationModal
        report={selectedReport}
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        onStatusUpdated={onRefresh}
      />
    </div>
  );
};
