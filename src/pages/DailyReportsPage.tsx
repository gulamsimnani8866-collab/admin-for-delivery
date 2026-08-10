import React, { useState } from 'react';
import { DailyReport, UserProfile, SystemSettings, VerificationStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatINR, getPeriodKeyForDate } from '../services/calculationService';
import { ReportVerificationModal } from '../components/reports/ReportVerificationModal';
import { ReportEditModal } from '../components/reports/ReportEditModal';
import { deleteReport } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';
import { useAuth } from '../context/AuthContext';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  Edit,
  Trash2,
  FileImage,
  Calendar
} from 'lucide-react';

interface DailyReportsPageProps {
  reports: DailyReport[];
  users: UserProfile[];
  settings: SystemSettings;
  onRefresh: () => void;
  searchQuery: string;
}

export const DailyReportsPage: React.FC<DailyReportsPageProps> = ({
  reports,
  users,
  settings,
  onRefresh,
  searchQuery
}) => {
  const { adminProfile } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');

  const [verifyingReport, setVerifyingReport] = useState<DailyReport | null>(null);
  const [editingReport, setEditingReport] = useState<DailyReport | null>(null);

  const handleDelete = async (report: DailyReport) => {
    if (!adminProfile || !window.confirm(`Delete daily report for ${report.userName} on ${report.date}?`)) return;
    try {
      await deleteReport(report.id, report.userId);
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'REPORT_DELETED',
        report.id,
        `${report.userName} (${report.date})`
      );
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const filteredReports = reports.filter(r => {
    const matchesStatus = statusFilter === 'all' || r.verificationStatus === statusFilter;
    const matchesUser = selectedUserId === 'all' || r.userId === selectedUserId;
    const matchesDate = !selectedDate || r.date === selectedDate;

    const q = searchQuery.toLowerCase();
    const matchesQuery =
      !q ||
      r.userName.toLowerCase().includes(q) ||
      r.userEmail.toLowerCase().includes(q) ||
      r.date.includes(q) ||
      r.id.toLowerCase().includes(q);

    return matchesStatus && matchesUser && matchesDate && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Status Filter */}
          <div className="flex items-center space-x-1.5">
            <span className="text-xs text-slate-600 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1 rounded-xl glass-input text-xs"
            >
              <option value="all" className="bg-white text-slate-900">All Statuses</option>
              <option value="pending" className="bg-white text-slate-900">Pending</option>
              <option value="verified" className="bg-white text-slate-900">Verified</option>
              <option value="rejected" className="bg-white text-slate-900">Rejected</option>
            </select>
          </div>

          {/* User Filter */}
          <div className="flex items-center space-x-1.5">
            <span className="text-xs text-slate-600 font-medium">Partner:</span>
            <select
              value={selectedUserId}
              onChange={e => setSelectedUserId(e.target.value)}
              className="px-2.5 py-1 rounded-xl glass-input text-xs max-w-[160px] sm:max-w-none truncate"
            >
              <option value="all" className="bg-white text-slate-900">All Partners</option>
              {users.map(u => (
                <option key={u.uid} value={u.uid} className="bg-white text-slate-900">
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          {/* Date Picker Filter */}
          <div className="flex items-center space-x-1.5">
            <span className="text-xs text-slate-600 font-medium">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="px-2.5 py-1 rounded-xl glass-input text-xs text-slate-900"
            />
            {selectedDate && (
              <button
                onClick={() => setSelectedDate('')}
                className="text-xs text-orange-600 hover:underline font-bold"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-600 font-semibold font-mono tabular-nums">
          Showing <span className="text-orange-600 font-bold">{filteredReports.length}</span> reports
        </div>
      </div>

      {/* Reports Table */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#fcf9f2] border-b border-[#e6dcce] text-slate-700 font-bold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-3 sm:px-4 py-3">Partner</th>
                <th className="px-3 sm:px-4 py-3">Date</th>
                <th className="px-3 sm:px-4 py-3">Total</th>
                <th className="px-3 sm:px-4 py-3">Completed</th>
                <th className="px-3 sm:px-4 py-3">Returns</th>
                <th className="px-3 sm:px-4 py-3">Rate</th>
                <th className="px-3 sm:px-4 py-3">Earnings</th>
                <th className="px-3 sm:px-4 py-3">Verification</th>
                <th className="px-3 sm:px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No daily reports match the current filter selection.
                  </td>
                </tr>
              ) : (
                filteredReports.map(report => (
                  <tr key={report.id} className="hover:bg-[#fbf7ee] transition-colors">
                    <td className="px-3 sm:px-4 py-2.5">
                      <p className="font-bold text-slate-900 truncate max-w-[150px] sm:max-w-none">{report.userName}</p>
                      <p className="text-[10px] text-slate-500 font-mono truncate max-w-[150px] sm:max-w-none">{report.userEmail}</p>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-100/90 border border-orange-300 text-orange-800 font-mono text-xs font-bold tabular-nums shadow-xs">
                        <Calendar className="w-3 h-3 text-orange-600" />
                        <span>{report.date}</span>
                      </span>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-900 font-mono tabular-nums font-semibold">{report.totalParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-emerald-600">{report.completedParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-rose-600">{report.returnParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-orange-600">₹{report.appliedRate}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-slate-900">{formatINR(report.earnings)}</td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <StatusBadge status={report.verificationStatus} />
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-right space-x-1">
                      <button
                        onClick={() => setVerifyingReport(report)}
                        className="p-1.5 rounded-lg bg-orange-50 text-orange-600 hover:bg-orange-600 hover:text-white border border-orange-200 transition-colors"
                        title="View / Verify Screenshot Proof"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingReport(report)}
                        className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white border border-amber-200 transition-colors"
                        title="Edit Report"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(report)}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-200 transition-colors"
                        title="Delete Report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <ReportVerificationModal
        report={verifyingReport}
        isOpen={!!verifyingReport}
        onClose={() => setVerifyingReport(null)}
        onStatusUpdated={onRefresh}
      />

      <ReportEditModal
        report={editingReport}
        isOpen={!!editingReport}
        onClose={() => setEditingReport(null)}
        settings={settings}
        onReportUpdated={onRefresh}
      />
    </div>
  );
};
