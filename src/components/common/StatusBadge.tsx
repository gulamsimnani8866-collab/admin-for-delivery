import React from 'react';
import { AccountStatus, VerificationStatus, PaymentStatus } from '../../types';

type BadgeType = AccountStatus | VerificationStatus | PaymentStatus;

interface StatusBadgeProps {
  status: BadgeType;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const getStyles = () => {
    switch (status) {
      case 'active':
      case 'verified':
      case 'paid':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 glow-border-emerald';
      case 'pending':
      case 'approved':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'disabled':
      case 'rejected':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border capitalize ${padding} ${getStyles()}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${
        status === 'active' || status === 'verified' || status === 'paid' ? 'bg-emerald-400 animate-pulse' :
        status === 'pending' || status === 'approved' ? 'bg-amber-400' : 'bg-rose-400'
      }`} />
      {status}
    </span>
  );
};
