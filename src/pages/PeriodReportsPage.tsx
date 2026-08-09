import React, { useState } from 'react';
import { UserProfile, DailyReport, PaymentRecord, SystemSettings, PeriodSummary } from '../types';
import { getPeriodDateRange, formatINR } from '../services/calculationService';
import { generatePeriodPDFReport } from '../services/pdfService';
import { StatusBadge } from '../components/common/StatusBadge';
import { CalendarDays, Download, FileSpreadsheet, Users } from 'lucide-react';

interface PeriodReportsPageProps {
  users: UserProfile[];
  reports: DailyReport[];
  payments: PaymentRecord[];
  settings: SystemSettings;
}

export const PeriodReportsPage: React.FC<PeriodReportsPageProps> = ({
  users = [],
  reports = [],
  payments = [],
  settings
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.uid || '');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(8); // August
  const [selectedPeriodNum, setSelectedPeriodNum] = useState<1 | 2>(1);

  const activeUserId = selectedUserId || users[0]?.uid || '';
  const selectedUser = users.find(u => u.uid === activeUserId) || users[0];

  const monthStr = String(selectedMonth).padStart(2, '0');
  const periodKey = `${selectedYear}-${monthStr}-P${selectedPeriodNum}`;
  const dateRange = getPeriodDateRange(periodKey);

  // Filter reports matching selected user and date range
  const periodReports = reports.filter(r => {
    if (!activeUserId || r.userId !== activeUserId) return false;
    return r.date >= dateRange.startDate && r.date <= dateRange.endDate;
  });

  // Calculate summary metrics
  const totalReportingDays = dateRange.totalDays;
  const reportsSubmitted = periodReports.length;
  const reportsMissing = Math.max(0, totalReportingDays - reportsSubmitted);

  const totalParcels = periodReports.reduce((a, b) => a + (b.totalParcels || 0), 0);
  const completedParcels = periodReports.reduce((a, b) => a + (b.completedParcels || 0), 0);
  const returnParcels = periodReports.reduce((a, b) => a + (b.returnParcels || 0), 0);

  const totalEarnings = periodReports.reduce((a, b) => a + (b.earnings || 0), 0);
  const verifiedEarnings = periodReports
    .filter(r => r.verificationStatus === 'verified')
    .reduce((a, b) => a + (b.earnings || 0), 0);
  const pendingEarnings = periodReports
    .filter(r => r.verificationStatus === 'pending')
    .reduce((a, b) => a + (b.earnings || 0), 0);

  // Check matching payment record
  const matchingPayment = payments.find(p => p.userId === activeUserId && p.periodKey === periodKey);
  const paymentStatus = matchingPayment ? matchingPayment.status : 'pending';

  const summary: PeriodSummary = {
    periodKey,
    userId: activeUserId,
    userName: selectedUser?.name || 'Delivery Partner',
    year: selectedYear,
    month: selectedMonth,
    periodNumber: selectedPeriodNum,
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    totalReportingDays,
    reportsSubmitted,
    reportsMissing,
    totalParcels,
    completedParcels,
    returnParcels,
    totalEarnings,
    verifiedEarnings,
    pendingEarnings,
    paymentStatus
  };

  const handleDownloadPDF = () => {
    if (!selectedUser) {
      alert('Please select a delivery partner to generate a PDF report.');
      return;
    }
    generatePeriodPDFReport(summary, selectedUser, periodReports, settings);
  };

  if (users.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl bg-slate-900/80 border border-slate-800 glass-card space-y-3">
        <Users className="w-12 h-12 text-slate-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-200">No Delivery Partners Registered</h3>
        <p className="text-xs text-slate-400">
          Create a delivery partner account under "Users" tab to generate 15-day period reports.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Selector Controls */}
      <div className="p-3.5 sm:p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Partner</label>
          <select
            value={activeUserId}
            onChange={e => setSelectedUserId(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
          >
            {users.map(u => (
              <option key={u.uid} value={u.uid} className="bg-white text-slate-900">
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Month & Year</label>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl glass-input text-xs"
            >
              {[
                { m: 1, name: 'Jan' }, { m: 2, name: 'Feb' }, { m: 3, name: 'Mar' }, { m: 4, name: 'Apr' },
                { m: 5, name: 'May' }, { m: 6, name: 'Jun' }, { m: 7, name: 'Jul' }, { m: 8, name: 'Aug' },
                { m: 9, name: 'Sep' }, { m: 10, name: 'Oct' }, { m: 11, name: 'Nov' }, { m: 12, name: 'Dec' }
              ].map(item => (
                <option key={item.m} value={item.m} className="bg-white text-slate-900">{item.name}</option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl glass-input text-xs font-mono"
            >
              <option value={2026} className="bg-white text-slate-900">2026</option>
              <option value={2025} className="bg-white text-slate-900">2025</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reporting Period</label>
          <select
            value={selectedPeriodNum}
            onChange={e => setSelectedPeriodNum(Number(e.target.value) as 1 | 2)}
            className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
          >
            <option value={1} className="bg-white text-slate-900">Period 1 (1st - 15th)</option>
            <option value={2} className="bg-white text-slate-900">Period 2 (16th - End of Month)</option>
          </select>
        </div>

        <div>
          <button
            onClick={handleDownloadPDF}
            className="w-full py-2 px-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-md shadow-orange-500/20 hover:opacity-90 transition-all"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Generate Official PDF Statement</span>
          </button>
        </div>
      </div>

      {/* Selected Period Details Header */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <span className="px-2.5 py-1 rounded-md bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-mono font-bold tabular-nums">
            {periodKey}
          </span>
          <h3 className="text-lg sm:text-xl font-heading font-extrabold text-[#1a1208] mt-2">{dateRange.label}</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Partner: <span className="text-slate-900 font-bold">{selectedUser?.name || 'Selected Partner'}</span> • Dates: <span className="font-mono tabular-nums font-semibold">{dateRange.startDate} → {dateRange.endDate}</span> ({totalReportingDays} Days)
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="text-left sm:text-right">
            <p className="text-[10px] text-slate-600 uppercase font-bold">Payment Status</p>
            <StatusBadge status={paymentStatus} />
          </div>
        </div>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white border border-[#e6dcce] shadow-sm">
          <p className="text-[10px] text-slate-600 font-bold uppercase">Total Days</p>
          <p className="text-lg sm:text-xl font-extrabold text-[#1a1208] font-mono tabular-nums mt-1">{totalReportingDays}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <p className="text-[10px] text-emerald-700 font-bold uppercase">Submitted</p>
          <p className="text-lg sm:text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">{reportsSubmitted}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-rose-50 border border-rose-200">
          <p className="text-[10px] text-rose-700 font-bold uppercase">Missing</p>
          <p className="text-lg sm:text-xl font-bold text-rose-700 font-mono tabular-nums mt-1">{reportsMissing}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-orange-50 border border-orange-200">
          <p className="text-[10px] text-orange-700 font-bold uppercase">Completed</p>
          <p className="text-lg sm:text-xl font-bold text-orange-700 font-mono tabular-nums mt-1">{completedParcels}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-[10px] text-amber-700 font-bold uppercase">Verified Earnings</p>
          <p className="text-lg sm:text-xl font-bold text-amber-700 font-mono tabular-nums mt-1">{formatINR(verifiedEarnings)}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-purple-50 border border-purple-200">
          <p className="text-[10px] text-purple-700 font-bold uppercase">Pending Earnings</p>
          <p className="text-lg sm:text-xl font-bold text-purple-700 font-mono tabular-nums mt-1">{formatINR(pendingEarnings)}</p>
        </div>
      </div>

      {/* Period Daily Logs Table */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm p-4 sm:p-5">
        <h4 className="text-xs sm:text-sm font-heading font-bold text-[#1a1208] mb-3 sm:mb-4">Period Itemized Daily Logs</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#fcf9f2] text-slate-700 uppercase text-[10px] font-bold border-b border-[#e6dcce]">
              <tr>
                <th className="px-3 sm:px-4 py-2.5">Date</th>
                <th className="px-3 sm:px-4 py-2.5">Total Parcels</th>
                <th className="px-3 sm:px-4 py-2.5">Completed</th>
                <th className="px-3 sm:px-4 py-2.5">Returns</th>
                <th className="px-3 sm:px-4 py-2.5">Applied Rate</th>
                <th className="px-3 sm:px-4 py-2.5">Daily Earnings</th>
                <th className="px-3 sm:px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {periodReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No daily reports recorded for this 15-day period window.
                  </td>
                </tr>
              ) : (
                periodReports.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-slate-200">{r.date}</td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-300 font-mono tabular-nums">{r.totalParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-emerald-400">{r.completedParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-rose-400">{r.returnParcels}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-orange-400">₹{r.appliedRate}</td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-slate-100">{formatINR(r.earnings)}</td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <StatusBadge status={r.verificationStatus} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
