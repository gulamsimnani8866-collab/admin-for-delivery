import React from 'react';
import { DailyReport, UserProfile, SystemSettings } from '../types';
import { formatINR } from '../services/calculationService';
import { Zap } from 'lucide-react';

interface EarningsPageProps {
  reports: DailyReport[];
  users: UserProfile[];
  settings: SystemSettings;
}

export const EarningsPage: React.FC<EarningsPageProps> = ({ reports = [], users = [], settings }) => {
  const activeReports = reports || [];
  const activeUsers = users || [];

  // Aggregate verified earnings
  const verifiedReports = activeReports.filter(r => r && r.verificationStatus === 'verified');
  
  const lifetimeVerifiedEarnings = verifiedReports.reduce((a, b) => a + (b.earnings || 0), 0);

  // Period 1 vs Period 2 earnings breakdown safely
  const period1Earnings = verifiedReports
    .filter(r => r.date && typeof r.date === 'string' && r.date.length >= 10 && r.date.substring(8, 10) <= '15')
    .reduce((a, b) => a + (b.earnings || 0), 0);

  const period2Earnings = verifiedReports
    .filter(r => r.date && typeof r.date === 'string' && r.date.length >= 10 && r.date.substring(8, 10) > '15')
    .reduce((a, b) => a + (b.earnings || 0), 0);

  // Tier 1 vs Tier 2 parcel breakdown
  const tierThreshold = settings?.tierThreshold || 70;
  const tier1Rate = settings?.tier1Rate || 16;
  const tier2Rate = settings?.tier2Rate || 17;

  const tier2Reports = activeReports.filter(r => r && (r.completedParcels || 0) >= tierThreshold);

  return (
    <div className="space-y-6">
      {/* Rate Tiering Formula Banner */}
      <div className="p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Zap className="w-5 h-5 text-orange-600 fill-current" />
              <h3 className="text-lg font-extrabold text-[#1a1208]">Tiered Compensation Model</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Dynamic rate application enforced by trusted system rules. Rate cannot be mutated by clients.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <div className="px-4 py-2 rounded-xl bg-[#fbf7ee] border border-[#e6dcce] text-center">
              <p className="text-[10px] text-slate-600 font-bold uppercase">&lt; {tierThreshold} Parcels</p>
              <p className="text-base font-black text-orange-600 mt-0.5">₹{tier1Rate} / parcel</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-orange-50 border border-orange-200 text-center shadow-sm">
              <p className="text-[10px] text-orange-800 font-bold uppercase">≥ {tierThreshold} Parcels</p>
              <p className="text-base font-black text-emerald-700 mt-0.5">₹{tier2Rate} / parcel</p>
            </div>
          </div>
        </div>
      </div>

      {/* Aggregate Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
          <p className="text-xs font-bold text-slate-600 uppercase">Lifetime Verified Payouts</p>
          <h3 className="text-2xl font-black text-emerald-600 mt-2">{formatINR(lifetimeVerifiedEarnings)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Across all verified daily logs</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
          <p className="text-xs font-bold text-slate-600 uppercase">Period 1 Earnings (1-15th)</p>
          <h3 className="text-2xl font-black text-orange-600 mt-2">{formatINR(period1Earnings)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">First half month disbursements</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
          <p className="text-xs font-bold text-slate-600 uppercase">Period 2 Earnings (16th-End)</p>
          <h3 className="text-2xl font-black text-purple-600 mt-2">{formatINR(period2Earnings)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Second half month disbursements</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
          <p className="text-xs font-bold text-slate-600 uppercase">High Performance Logs (≥{tierThreshold})</p>
          <h3 className="text-2xl font-black text-amber-600 mt-2">{tier2Reports.length} Logs</h3>
          <p className="text-[11px] text-slate-500 mt-1">Earned top tier ₹{tier2Rate}/pc rate</p>
        </div>
      </div>

      {/* Partner Earnings Summary Leaderboard Table */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm p-5">
        <h4 className="text-sm font-bold text-[#1a1208] mb-4 flex items-center justify-between">
          <span>Partner Earnings Overview</span>
          <span className="text-xs text-orange-600 font-semibold">Auto calculated from verified logs</span>
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#fcf9f2] border-b border-[#e6dcce] text-slate-700 uppercase font-bold text-[10px]">
              <tr>
                <th className="px-4 py-3">Delivery Partner</th>
                <th className="px-4 py-3">Total Logs</th>
                <th className="px-4 py-3">Completed Parcels</th>
                <th className="px-4 py-3">Tier 2 Hits (≥{tierThreshold})</th>
                <th className="px-4 py-3">Verified Earnings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6dcce]">
              {activeUsers.map(u => {
                if (!u) return null;
                const uReports = activeReports.filter(r => r && r.userId === u.uid && r.verificationStatus === 'verified');
                const uParcels = uReports.reduce((a, b) => a + (b.completedParcels || 0), 0);
                const uTier2Count = uReports.filter(r => (r.completedParcels || 0) >= tierThreshold).length;
                const uEarnings = uReports.reduce((a, b) => a + (b.earnings || 0), 0);

                return (
                  <tr key={u.uid} className="hover:bg-[#fbf7ee]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1a1208]">{u.name || 'Unnamed Partner'}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-900 font-semibold">{uReports.length}</td>
                    <td className="px-4 py-3 font-bold text-orange-600">{uParcels}</td>
                    <td className="px-4 py-3 font-bold text-amber-600">{uTier2Count}</td>
                    <td className="px-4 py-3 font-bold text-emerald-600 text-sm">{formatINR(uEarnings)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
