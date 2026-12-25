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
      <div className="p-6 rounded-xl bg-white border border-line glass-card shadow-sm flex items-center space-x-5">
        <div className="w-16 h-16 rounded-xl bg-route flex items-center justify-center text-white font-black text-2xl shadow-md shadow-panel">
          {adminProfile.email.substring(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="flex items-center space-x-3">
            <h2 className="text-xl font-extrabold text-ink">{adminProfile.name || 'Admin User'}</h2>
            <StatusBadge status={adminProfile.accountStatus} />
          </div>
          <p className="text-xs text-ink-secondary mt-1">Role: <span className="text-route font-bold uppercase">{adminProfile.role}</span></p>
        </div>
      </div>

      {/* Database Record Inspection Card */}
      <div className="p-6 rounded-xl bg-white border border-line glass-card shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-ink flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Realtime Database Profile Record (/admins/{adminProfile.uid})</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Primary Identity UID</p>
            <p className="text-route-hover font-bold mt-1 truncate">{adminProfile.uid}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Authenticated Email</p>
            <p className="text-ink font-bold mt-1 truncate">{adminProfile.email}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Account Role Authorization</p>
            <p className="text-emerald-700 font-bold mt-1">{adminProfile.role}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Account Status</p>
            <p className="text-emerald-700 font-bold mt-1">{adminProfile.accountStatus}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Profile Created Timestamp</p>
            <p className="text-ink font-semibold mt-1">{new Date(adminProfile.createdAt).toLocaleString()}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-line">
            <p className="text-[10px] text-ink-secondary font-bold font-sans uppercase">Last Successful Login</p>
            <p className="text-ink font-semibold mt-1">{new Date(adminProfile.lastLoginAt).toLocaleString()}</p>
          </div>
        </div>

        {/* Security Rule Notice */}
        <div className="p-4 rounded-xl bg-route-soft border border-route-border text-xs text-ink space-y-1">
          <p className="font-bold flex items-center gap-1.5 text-route-hover">
            <ShieldCheck className="w-4 h-4 text-route" />
            Security Rule Enforcement
          </p>
          <p className="text-[11px] text-ink">
            Password is strictly managed by Firebase Authentication and is NEVER stored inside the Realtime Database.
          </p>
        </div>
      </div>
    </div>
  );
};
