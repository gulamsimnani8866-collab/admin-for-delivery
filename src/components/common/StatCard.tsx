import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  color?: 'cyan' | 'emerald' | 'amber' | 'indigo' | 'rose' | 'purple';
  trend?: {
    value: string;
    isUp: boolean;
  };
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'cyan',
  trend,
  onClick
}) => {
  const colorMap = {
    cyan: {
      bg: 'from-sky-500/10 to-blue-500/5',
      iconBg: 'bg-sky-50 text-sky-600 border-sky-200',
      border: 'hover:border-sky-400',
      text: 'text-sky-600',
      titleText: 'text-sky-800'
    },
    emerald: {
      bg: 'from-emerald-500/10 to-teal-500/5',
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      border: 'hover:border-emerald-400',
      text: 'text-emerald-600',
      titleText: 'text-emerald-800'
    },
    amber: {
      bg: 'from-amber-500/10 to-yellow-500/5',
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200',
      border: 'hover:border-amber-400',
      text: 'text-amber-600',
      titleText: 'text-amber-800'
    },
    indigo: {
      bg: 'from-indigo-500/10 to-violet-500/5',
      iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200',
      border: 'hover:border-indigo-400',
      text: 'text-indigo-600',
      titleText: 'text-indigo-800'
    },
    purple: {
      bg: 'from-purple-500/10 to-pink-500/5',
      iconBg: 'bg-purple-50 text-purple-600 border-purple-200',
      border: 'hover:border-purple-400',
      text: 'text-purple-600',
      titleText: 'text-purple-800'
    },
    rose: {
      bg: 'from-rose-500/10 to-red-500/5',
      iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
      border: 'hover:border-rose-400',
      text: 'text-rose-600',
      titleText: 'text-rose-800'
    }
  };

  const activeColor = colorMap[color];

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden rounded-xl bg-white border border-[#e6dcce] p-3.5 sm:p-4.5 glass-card shadow-sm transition-all duration-300 ${activeColor.border} ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] sm:text-xs font-black uppercase tracking-wider truncate ${activeColor.titleText}`}>{title}</p>
          <h3 className="text-lg sm:text-2xl font-extrabold text-[#1a1208] mt-1 sm:mt-1.5 tracking-tight font-mono tabular-nums truncate">{value}</h3>
          {subtitle && <p className="text-[10px] sm:text-xs text-slate-500 mt-1 truncate">{subtitle}</p>}
        </div>
        <div className={`p-2 sm:p-2.5 rounded-lg border shrink-0 ${activeColor.iconBg}`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>

      {trend && (
        <div className="mt-2 sm:mt-3 flex items-center gap-1 text-[11px] sm:text-xs">
          <span className={`font-mono tabular-nums font-bold ${trend.isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
            {trend.isUp ? '↑' : '↓'} {trend.value}
          </span>
          <span className="text-slate-500">vs last period</span>
        </div>
      )}
    </div>
  );
};

