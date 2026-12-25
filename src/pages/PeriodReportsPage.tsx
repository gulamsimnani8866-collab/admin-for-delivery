import React, { useMemo, useState } from 'react';
import { UserProfile, DailyReport, PaymentRecord, SystemSettings } from '../types';
import { getPeriodDateRange, getDaysInMonth, formatINR, isAbsentReport } from '../services/calculationService';
import { StatusBadge } from '../components/common/StatusBadge';
import { Users, Mail, Truck, MapPin, Phone, ChevronDown } from 'lucide-react';

interface PeriodReportsPageProps {
  users: UserProfile[];
  reports: DailyReport[];
  payments: PaymentRecord[];
  settings: SystemSettings;
}

const MONTHS = [
  { m: 1, name: 'January' },
  { m: 2, name: 'February' },
  { m: 3, name: 'March' },
  { m: 4, name: 'April' },
  { m: 5, name: 'May' },
  { m: 6, name: 'June' },
  { m: 7, name: 'July' },
  { m: 8, name: 'August' },
  { m: 9, name: 'September' },
  { m: 10, name: 'October' },
  { m: 11, name: 'November' },
  { m: 12, name: 'December' }
];

export const PeriodReportsPage: React.FC<PeriodReportsPageProps> = ({
  users = [],
  reports = []
}) => {
  const [initialDate] = useState(() => new Date());
  const [selectedYear, setSelectedYear] = useState<number>(() => initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => initialDate.getMonth() + 1);
  const [selectedPeriodNum, setSelectedPeriodNum] = useState<1 | 2>(() =>
    initialDate.getDate() <= 15 ? 1 : 2
  );
  const [expandedPartners, setExpandedPartners] = useState<Record<string, boolean>>({});

  const togglePartnerLogs = (partnerId: string) => {
    setExpandedPartners(prev => ({
      ...prev,
      [partnerId]: !prev[partnerId]
    }));
  };

  const availableYears = useMemo(() => {
    const years = new Set<number>([2025, 2026, new Date().getFullYear()]);
    reports.forEach(r => {
      const y = Number(r.date?.slice(0, 4));
      if (Number.isInteger(y) && y >= 2020 && y <= 2100) {
        years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [reports]);

  const monthStr = String(selectedMonth).padStart(2, '0');
  const periodKey = `${selectedYear}-${monthStr}-P${selectedPeriodNum}`;
  const dateRange = getPeriodDateRange(periodKey);

  const monthFullName = MONTHS.find(item => item.m === selectedMonth)?.name || '';
  const shortMonthName = new Date(selectedYear, selectedMonth - 1, 1).toLocaleString('en-US', {
    month: 'short'
  });
  const startDayPadded = String(selectedPeriodNum === 1 ? 1 : 16).padStart(2, '0');
  const endDayPadded = String(
    selectedPeriodNum === 1 ? 15 : getDaysInMonth(selectedYear, selectedMonth - 1)
  ).padStart(2, '0');
  const reportingTitle = `${startDayPadded} to ${endDayPadded} ${monthFullName} ${selectedYear} Shipment Reporting`;
  const compactDateRange = `${startDayPadded} to ${endDayPadded} ${shortMonthName} ${selectedYear}`;

  // Filter all delivery partners' reports matching the selected period
  const periodReports = useMemo(() => {
    return reports
      .filter(r => r.date && r.date >= dateRange.startDate && r.date <= dateRange.endDate)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (a.userName || '').localeCompare(b.userName || '');
      });
  }, [reports, dateRange.startDate, dateRange.endDate]);

  // Calculate aggregate period metrics across all delivery partners
  const totalReportingDays = dateRange.totalDays;
  const submittedDays = useMemo(
    () => new Set(periodReports.map(r => r.date)).size,
    [periodReports]
  );
  const absentDays = useMemo(
    () => periodReports.filter(isAbsentReport).length,
    [periodReports]
  );
  const completedParcels = periodReports.reduce(
    (sum, r) => sum + (Number(r.completedParcels) || 0),
    0
  );
  const totalEarnings = periodReports.reduce(
    (sum, r) => sum + (Number(r.earnings) || 0),
    0
  );

  // Group reports by delivery partner for the selected period
  const partnerSummaries = useMemo(() => {
    const userMap = new Map<string, UserProfile>();
    users.forEach(u => {
      if (u.uid) userMap.set(u.uid, u);
      if (u.userId) userMap.set(u.userId, u);
    });

    const grouped = new Map<string, DailyReport[]>();
    periodReports.forEach(report => {
      const key = report.userId || report.userEmail || report.userName || 'unknown';
      const existing = grouped.get(key);
      if (existing) {
        existing.push(report);
      } else {
        grouped.set(key, [report]);
      }
    });

    return Array.from(grouped.entries())
      .map(([partnerId, logs]) => {
        const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));
        const profile = userMap.get(partnerId);
        const name = profile?.name || sortedLogs[0]?.userName || 'Delivery Partner';
        const email = profile?.email || sortedLogs[0]?.userEmail || '—';
        const deliveryPartner = profile?.deliveryPartner || '—';
        const hubName = profile?.hubName || '—';
        const mobile = profile?.mobile || '—';

        return {
          partnerId,
          name,
          email,
          deliveryPartner,
          hubName,
          mobile,
          completedParcels: sortedLogs.reduce((sum, r) => sum + (Number(r.completedParcels) || 0), 0),
          absentDays: sortedLogs.filter(isAbsentReport).length,
          totalEarnings: sortedLogs.reduce((sum, r) => sum + (Number(r.earnings) || 0), 0),
          logs: sortedLogs
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [periodReports, users]);

  if (users.length === 0 && reports.length === 0) {
    return (
      <div className="p-12 text-center rounded-xl bg-white border border-[#e6dcce] glass-card space-y-3">
        <Users className="w-12 h-12 text-slate-400 mx-auto" />
        <h3 className="text-lg font-bold text-[#1a1208] dark:text-slate-100">No Delivery Partners Registered</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Create a delivery partner account under "Users" tab to generate period reports.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Selector Controls */}
      <div className="p-3.5 sm:p-5 rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Month</label>
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
          >
            {MONTHS.map(item => (
              <option key={item.m} value={item.m} className="bg-white text-slate-900">{item.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Year</label>
          <select
            value={selectedYear}
            onChange={e => setSelectedYear(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
          >
            {availableYears.map(year => (
              <option key={year} value={year} className="bg-white text-slate-900">{year}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reporting Period</label>
          <select
            value={selectedPeriodNum}
            onChange={e => setSelectedPeriodNum(Number(e.target.value) as 1 | 2)}
            className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
          >
            <option value={1} className="bg-white text-slate-900">Period 1 (1st - 15th)</option>
            <option value={2} className="bg-white text-slate-900">Period 2 (16th - End of Month)</option>
          </select>
        </div>
      </div>

      {/* Selected Period Header */}
      <div className="p-4 sm:p-6 rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm">
        <h3 className="text-lg sm:text-xl font-heading font-extrabold text-[#1a1208] dark:text-slate-100">
          {reportingTitle}
        </h3>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <p className="text-[10px] text-emerald-700 font-bold uppercase">Submitted</p>
          <p className="text-lg sm:text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {submittedDays}
            <span className="text-xs font-semibold text-emerald-600/80 ml-1">/ {totalReportingDays} days</span>
          </p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-rose-50 border border-rose-200">
          <p className="text-[10px] text-rose-700 font-bold uppercase">Absent Days</p>
          <p className="text-lg sm:text-xl font-bold text-rose-700 font-mono tabular-nums mt-1">{absentDays}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-orange-50 border border-orange-200">
          <p className="text-[10px] text-orange-700 font-bold uppercase">Completed</p>
          <p className="text-lg sm:text-xl font-bold text-orange-700 font-mono tabular-nums mt-1">{completedParcels}</p>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-[10px] text-amber-700 font-bold uppercase">Earnings</p>
          <p className="text-lg sm:text-xl font-bold text-amber-700 font-mono tabular-nums mt-1">{formatINR(totalEarnings)}</p>
        </div>
      </div>

      {/* Partner-wise Period Summary List */}
      {partnerSummaries.length === 0 ? (
        <div className="rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No daily reports recorded for this reporting period.
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          {partnerSummaries.map(partner => {
            const isExpanded = Boolean(expandedPartners[partner.partnerId]);
            const logsPanelId = `partner-logs-${partner.partnerId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

            return (
              <div
                key={partner.partnerId}
                className="rounded-xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Partner Identity & Contact Details */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <h4 className="text-base sm:text-lg font-bold text-[#1a1208] dark:text-slate-100 leading-tight">
                        {partner.name}
                      </h4>
                      <span className="text-xs sm:text-sm font-normal text-slate-600 dark:text-slate-300">
                        {compactDateRange}
                      </span>
                    </div>

                    <p className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 break-all">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{partner.email}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400">Partner:</span>
                        <span className="font-medium text-[#1a1208] dark:text-slate-100">{partner.deliveryPartner}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400">Hub:</span>
                        <span className="font-medium text-[#1a1208] dark:text-slate-100">{partner.hubName}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400">Mobile:</span>
                        <span className="font-medium font-mono tabular-nums text-[#1a1208] dark:text-slate-100">{partner.mobile}</span>
                      </span>
                    </div>
                  </div>

                  {/* Highlighted Partner Metrics */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
                    <div className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-orange-50 border border-orange-200 min-w-[96px]">
                      <p className="text-[10px] text-orange-700 font-bold uppercase">Completed</p>
                      <p className="text-base sm:text-lg font-extrabold text-orange-700 font-mono tabular-nums mt-0.5">
                        {partner.completedParcels}
                      </p>
                    </div>
                    <div className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-rose-50 border border-rose-200 min-w-[90px]">
                      <p className="text-[10px] text-rose-700 font-bold uppercase">Absent</p>
                      <p className="text-base sm:text-lg font-extrabold text-rose-700 font-mono tabular-nums mt-0.5">
                        {partner.absentDays}
                        <span className="text-[10px] font-semibold text-rose-600/80 ml-1">
                          {partner.absentDays === 1 ? 'day' : 'days'}
                        </span>
                      </p>
                    </div>
                    <div className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-amber-50 border border-amber-200 min-w-[104px]">
                      <p className="text-[10px] text-amber-700 font-bold uppercase">Earnings</p>
                      <p className="text-base sm:text-lg font-extrabold text-amber-700 font-mono tabular-nums mt-0.5">
                        {formatINR(partner.totalEarnings)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Dropdown Toggle Button for Period Itemized Daily Logs */}
                <button
                  type="button"
                  onClick={() => togglePartnerLogs(partner.partnerId)}
                  aria-expanded={isExpanded}
                  aria-controls={logsPanelId}
                  className="w-full px-4 sm:px-5 py-2.5 border-t border-[#e6dcce] bg-[#fcf9f2] hover:bg-[#f6efe0] dark:bg-slate-900/60 dark:hover:bg-slate-800/70 flex items-center justify-between text-xs font-semibold text-[#1a1208] dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500/60"
                >
                  <span>
                    {isExpanded ? 'Hide' : 'Show'} Period Itemized Daily Logs{' '}
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 font-normal">
                      ({partner.logs.length} {partner.logs.length === 1 ? 'log' : 'logs'})
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-orange-600 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Collapsible Period Itemized Daily Logs Table */}
                {isExpanded && (
                  <div id={logsPanelId} className="border-t border-[#e6dcce] overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-[#fcf9f2] text-slate-700 uppercase text-[10px] font-bold border-b border-[#e6dcce]">
                        <tr>
                          <th className="px-3 sm:px-4 py-2.5">Partner</th>
                          <th className="px-3 sm:px-4 py-2.5">Date</th>
                          <th className="px-3 sm:px-4 py-2.5">Total Parcels</th>
                          <th className="px-3 sm:px-4 py-2.5">Completed</th>
                          <th className="px-3 sm:px-4 py-2.5">Returns</th>
                          <th className="px-3 sm:px-4 py-2.5">Applied Rate</th>
                          <th className="px-3 sm:px-4 py-2.5">Daily Earnings</th>
                          <th className="px-3 sm:px-4 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                        {partner.logs.map(r => {
                          const absent = isAbsentReport(r);
                          return (
                            <tr key={r.id} className="hover:bg-[#fbf7ee] dark:hover:bg-slate-800/40">
                              <td className="px-3 sm:px-4 py-2.5 font-semibold text-[#1a1208] dark:text-slate-200">{partner.name}</td>
                              <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-[#1a1208] dark:text-slate-200">{r.date}</td>
                              <td className="px-3 sm:px-4 py-2.5 text-slate-700 dark:text-slate-300 font-mono tabular-nums">{r.totalParcels}</td>
                              <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.completedParcels}</td>
                              <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-rose-700 dark:text-rose-400">{r.returnParcels}</td>
                              <td className="px-3 sm:px-4 py-2.5 font-mono tabular-nums text-orange-700 dark:text-orange-400">₹{r.appliedRate}</td>
                              <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-[#1a1208] dark:text-slate-100">{formatINR(r.earnings)}</td>
                              <td className="px-3 sm:px-4 py-2.5">
                                <div className="inline-flex items-center gap-1.5">
                                  <StatusBadge status={r.verificationStatus} />
                                  {absent && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                      Absent
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
