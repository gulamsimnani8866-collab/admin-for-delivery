import React from 'react';
import { StatCard } from '../components/common/StatCard';
import { PerformanceCharts } from '../components/dashboard/PerformanceCharts';
import { UserProfile, DailyReport, PaymentRecord } from '../types';
import { formatINR } from '../services/calculationService';
import {
  Users,
  UserCheck,
  UserX,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
  TrendingUp,
  CreditCard,
  AlertCircle
} from 'lucide-react';

interface DashboardPageProps {
  users: UserProfile[];
  reports: DailyReport[];
  payments: PaymentRecord[];
  onNavigate: (tab: any) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  users,
  reports,
  payments,
  onNavigate
}) => {
  // Stat aggregations
  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.accountStatus === 'active').length;
  const disabledUsers = users.filter(u => u.accountStatus === 'disabled').length;

  const todayStr = new Date().toISOString().substring(0, 10);
  const todaysReports = reports.filter(r => r.date === todayStr).length;

  const pendingVerificationCount = reports.filter(r => r.verificationStatus === 'pending').length;
  const verifiedReportsCount = reports.filter(r => r.verificationStatus === 'verified').length;

  const currentPeriodEarnings = reports.reduce((acc, r) => acc + (r.verificationStatus === 'verified' ? r.earnings : 0), 0);
  
  const pendingPaymentsCount = payments.filter(p => p.status === 'pending').length;
  const paidPaymentsCount = payments.filter(p => p.status === 'paid').length;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Welcome Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-base sm:text-xl font-heading font-bold text-[#1a1208]">Executive Command Center</h2>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 sm:mt-1">
            Realtime operations monitoring for Delivery Partner Daily Reporting System.
          </p>
        </div>

        {pendingVerificationCount > 0 && (
          <button
            onClick={() => onNavigate('pending-verification')}
            className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white text-[11px] sm:text-xs font-bold flex items-center justify-center space-x-2 animate-pulse hover:opacity-90 transition-all shadow-md shadow-orange-500/20 shrink-0"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-white" />
            <span className="font-extrabold text-white">{pendingVerificationCount} Reports Awaiting Verification</span>
          </button>
        )}
      </div>

      {/* 9 Summary Cards Grid in Requested Order */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3 sm:gap-4">
        {/* 1. Pending Verification */}
        <StatCard
          title="Pending Verification"
          value={pendingVerificationCount}
          subtitle="Requires Admin sign-off"
          icon={Clock}
          color="amber"
          onClick={() => onNavigate('pending-verification')}
        />

        {/* 2. Today's Reports */}
        <StatCard
          title="Today's Reports"
          value={todaysReports}
          subtitle={`Submitted on ${todayStr}`}
          icon={FileSpreadsheet}
          color="cyan"
          onClick={() => onNavigate('daily-reports')}
        />

        {/* 3. Verified Reports */}
        <StatCard
          title="Verified Reports"
          value={verifiedReportsCount}
          subtitle="Approved daily logs"
          icon={CheckCircle2}
          color="emerald"
          onClick={() => onNavigate('daily-reports')}
        />

        {/* 4. Period Verified Earnings */}
        <StatCard
          title="Period Verified Earnings"
          value={formatINR(currentPeriodEarnings)}
          subtitle="Total verified payouts accrued"
          icon={TrendingUp}
          color="purple"
          onClick={() => onNavigate('earnings')}
        />

        {/* 5. Pending Payments */}
        <StatCard
          title="Pending Payments"
          value={pendingPaymentsCount}
          subtitle="Period payouts awaiting clearing"
          icon={CreditCard}
          color="amber"
          onClick={() => onNavigate('payments')}
        />

        {/* 6. Paid Payments */}
        <StatCard
          title="Paid Payments"
          value={paidPaymentsCount}
          subtitle="Successfully disbursed payouts"
          icon={CreditCard}
          color="emerald"
          onClick={() => onNavigate('payments')}
        />

        {/* 7. Total Users */}
        <StatCard
          title="Total Users"
          value={totalUsers}
          subtitle="Registered delivery partners"
          icon={Users}
          color="indigo"
          onClick={() => onNavigate('users')}
        />

        {/* 8. Active Users */}
        <StatCard
          title="Active Users"
          value={activeUsers}
          subtitle="Authorized active partners"
          icon={UserCheck}
          color="emerald"
          onClick={() => onNavigate('users')}
        />

        {/* 9. Disabled Users */}
        <StatCard
          title="Disabled Users"
          value={disabledUsers}
          subtitle="Access restricted accounts"
          icon={UserX}
          color="rose"
          onClick={() => onNavigate('users')}
        />
      </div>

      {/* Performance & Parcel Charts */}
      <PerformanceCharts reports={reports} users={users} />
    </div>
  );
};
