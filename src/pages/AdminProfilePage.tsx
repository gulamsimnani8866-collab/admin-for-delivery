import React from 'react';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { ShieldCheck } from 'lucide-react';

export const AdminProfilePage: React.FC = () => {
  const { adminProfile } = useAuth();

  if (!adminProfile) return null;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header Profile Summary */}
      <div className="p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex items-center space-x-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-600 flex items-center justify-center text-white font-black text-2xl shadow-md shadow-orange-500/20">
          {adminProfile.email.substring(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="flex items-center space-x-3">
            <h2 className="text-xl font-extrabold text-[#1a1208]">{adminProfile.name || 'Admin User'}</h2>
            <StatusBadge status={adminProfile.accountStatus} />
          </div>
          <p className="text-xs text-slate-600 mt-1">Role: <span className="text-orange-600 font-bold uppercase">{adminProfile.role}</span></p>
        </div>
      </div>

      {/* Database Record Inspection Card */}
      <div className="p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-[#1a1208] flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Realtime Database Profile Record (/admins/{adminProfile.uid})</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Primary Identity UID</p>
            <p className="text-orange-700 font-bold mt-1 truncate">{adminProfile.uid}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Authenticated Email</p>
            <p className="text-slate-900 font-bold mt-1 truncate">{adminProfile.email}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Account Role Authorization</p>
            <p className="text-emerald-700 font-bold mt-1">{adminProfile.role}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Account Status</p>
            <p className="text-emerald-700 font-bold mt-1">{adminProfile.accountStatus}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Profile Created Timestamp</p>
            <p className="text-slate-800 font-semibold mt-1">{new Date(adminProfile.createdAt).toLocaleString()}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fbf7ee] border border-[#e6dcce]">
            <p className="text-[10px] text-slate-600 font-bold font-sans uppercase">Last Successful Login</p>
            <p className="text-slate-800 font-semibold mt-1">{new Date(adminProfile.lastLoginAt).toLocaleString()}</p>
          </div>
        </div>

        {/* Security Rule Notice */}
        <div className="p-4 rounded-xl bg-orange-50/80 border border-orange-200 text-xs text-orange-950 space-y-1">
          <p className="font-bold flex items-center gap-1.5 text-orange-800">
            <ShieldCheck className="w-4 h-4 text-orange-600" />
            Security Rule Enforcement
          </p>
          <p className="text-[11px] text-orange-900">
            Password is strictly managed by Firebase Authentication and is NEVER stored inside the Realtime Database.
          </p>
        </div>
      </div>
    </div>
  );
};
