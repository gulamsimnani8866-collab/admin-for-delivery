import React from 'react';
import { AccountStatus, VerificationStatus, PaymentStatus } from '../../types';

type BadgeType = AccountStatus | VerificationStatus | PaymentStatus | 'completed' | 'processing';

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
      case 'completed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
      case 'pending':
      case 'approved':
      case 'processing':
        return 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
      case 'disabled':
      case 'rejected':
        return 'bg-rose-100 text-rose-800 border-rose-300 font-bold';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300 font-bold';
    }
  };

  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-bold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border capitalize ${padding} ${getStyles()}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${
        status === 'active' || status === 'verified' || status === 'paid' || status === 'completed' ? 'bg-emerald-600 animate-pulse' :
        status === 'pending' || status === 'approved' || status === 'processing' ? 'bg-amber-600' : 'bg-rose-600'
      }`} />
      {status}
    </span>
  );
};
