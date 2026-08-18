import React from 'react';
import { UserProfile, DailyReport, PaymentRecord } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatINR, getInitials } from '../services/calculationService';
import { toggleUserStatus } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft,
  FileSpreadsheet,
  TrendingUp,
  CreditCard
} from 'lucide-react';

interface UserDetailPageProps {
  user: UserProfile;
  reports: DailyReport[];
  payments: PaymentRecord[];
  onBack: () => void;
  onNavigateTab: (tab: string) => void;
  onRefresh: () => void;
}

export const UserDetailPage: React.FC<UserDetailPageProps> = ({
  user,
  reports = [],
  payments = [],
  onBack,
  onNavigateTab,
  onRefresh
}) => {
  const { adminProfile } = useAuth();

  if (!user) return null;

  const userReports = (reports || []).filter(r => r && r.userId === user.uid);
  const userPayments = (payments || []).filter(p => p && p.userId === user.uid);

  const totalReports = userReports.length;
  const verifiedReports = userReports.filter(r => r.verificationStatus === 'verified').length;
  const pendingReports = userReports.filter(r => r.verificationStatus === 'pending').length;

  const totalCompletedParcels = userReports.reduce((acc, r) => acc + (r.completedParcels || 0), 0);
  const totalReturns = userReports.reduce((acc, r) => acc + (r.returnParcels || 0), 0);

  const totalEarnings = userReports.reduce((acc, r) => acc + (r.verificationStatus === 'verified' ? (r.earnings || 0) : 0), 0);
  const totalPaid = userPayments.filter(p => p.status === 'paid').reduce((acc, p) => acc + (p.totalEarnings || 0), 0);

  const handleToggleStatus = async () => {
    const newStatus = user.accountStatus === 'active' ? 'disabled' : 'active';
    try {
      await toggleUserStatus(user.uid, newStatus);
      if (adminProfile) {
        await logAdminAction(
          adminProfile.uid,
          adminProfile.email,
          newStatus === 'disabled' ? 'USER_DISABLED' : 'USER_ENABLED',
          user.uid,
          user.name
        );
      }
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="flex items-center space-x-2 text-xs font-semibold text-slate-400 hover:text-orange-400 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to User Directory</span>
      </button>

      {/* User Header Profile Summary */}
      <div className="p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-600 flex items-center justify-center text-white font-black text-xl shadow-md shadow-orange-500/20">
            {(user.name || 'U').substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-xl font-extrabold text-[#1a1208]">{user.name}</h2>
              <StatusBadge status={user.accountStatus} />
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                user.deliveryPartner === 'Flipkart'
                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                  : user.deliveryPartner === 'Shadowfax'
                  ? 'bg-orange-100 text-orange-800 border border-orange-200'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}>
                {user.deliveryPartner || 'Flipkart'}
              </span>
            </div>
            <p className="text-xs text-slate-600 font-mono mt-1">
              User ID: <span className="text-orange-600 font-bold">{user.userId || user.uid}</span>
              {user.employeeId && <> • Emp ID: <span className="text-slate-900 font-bold">{user.employeeId}</span></>}
              {user.hubName && <> • Hub: <span className="text-slate-900 font-bold">{user.hubName}</span></>}
              • Email: {user.email} • Mobile: {user.mobile || '-'}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigateTab('daily-reports')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center space-x-1.5 border border-[#e6dcce]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-orange-600" />
            <span>View Reports ({totalReports})</span>
          </button>
          <button
            onClick={() => onNavigateTab('earnings')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center space-x-1.5 border border-[#e6dcce]"
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span>View Earnings</span>
          </button>
          <button
            onClick={() => onNavigateTab('payments')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center space-x-1.5 border border-[#e6dcce]"
          >
            <CreditCard className="w-3.5 h-3.5 text-amber-600" />
            <span>View Payments</span>
          </button>
          <button
            onClick={handleToggleStatus}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              user.accountStatus === 'active'
                ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {user.accountStatus === 'active' ? 'Disable User' : 'Enable User'}
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#e6dcce] shadow-sm">
          <p className="text-[10px] text-slate-600 font-bold uppercase">Total Reports</p>
          <p className="text-xl font-extrabold text-[#1a1208] mt-1">{totalReports}</p>
        </div>
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <p className="text-[10px] text-emerald-700 font-bold uppercase">Verified Logs</p>
          <p className="text-xl font-bold text-emerald-700 mt-1">{verifiedReports}</p>
        </div>
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-[10px] text-amber-700 font-bold uppercase">Pending Verification</p>
          <p className="text-xl font-bold text-amber-700 mt-1">{pendingReports}</p>
        </div>
        <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
          <p className="text-[10px] text-orange-700 font-bold uppercase">Completed Parcels</p>
          <p className="text-xl font-bold text-orange-700 mt-1">{totalCompletedParcels}</p>
        </div>
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
          <p className="text-[10px] text-rose-700 font-bold uppercase">Total Returns</p>
          <p className="text-xl font-bold text-rose-700 mt-1">{totalReturns}</p>
        </div>
        <div className="p-4 rounded-xl bg-purple-50 border border-purple-200">
          <p className="text-[10px] text-purple-700 font-bold uppercase">Lifetime Verified Earnings</p>
          <p className="text-xl font-bold text-purple-700 mt-1">{formatINR(totalEarnings)}</p>
        </div>
      </div>

      {/* User's Recent Daily Reports Table */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm p-5">
        <h3 className="text-sm font-bold text-[#1a1208] mb-4">Partner Daily Report History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#fcf9f2] text-slate-700 uppercase text-[10px] font-bold border-b border-[#e6dcce]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Return</th>
                <th className="px-4 py-3">Applied Rate</th>
                <th className="px-4 py-3">Earnings</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {userReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    No daily reports submitted by this user yet.
                  </td>
                </tr>
              ) : (
                userReports.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-200">{r.date}</td>
                    <td className="px-4 py-3 text-slate-300">{r.totalParcels}</td>
                    <td className="px-4 py-3 font-bold text-emerald-400">{r.completedParcels}</td>
                    <td className="px-4 py-3 text-rose-400">{r.returnParcels}</td>
                    <td className="px-4 py-3 font-mono text-orange-400">₹{r.appliedRate}</td>
                    <td className="px-4 py-3 font-bold text-slate-100">{formatINR(r.earnings)}</td>
                    <td className="px-4 py-3">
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
