import React from 'react';
import {
  LayoutDashboard,
  Users,
  FileSpreadsheet,
  CheckCircle2,
  CalendarDays,
  TrendingUp,
  CreditCard,
  History,
  Settings,
  UserCheck,
  LogOut,
  ShieldCheck,
  Zap,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getInitials } from '../../services/calculationService';

export type NavTab = 
  | 'dashboard'
  | 'users'
  | 'daily-reports'
  | 'pending-verification'
  | 'period-reports'
  | 'earnings'
  | 'payments'
  | 'audit-logs'
  | 'system-settings'
  | 'admin-profile';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingCount?: number;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingCount = 0,
  isMobileOpen = false,
  onCloseMobile
}) => {
  const { logout, adminProfile } = useAuth();

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'daily-reports', label: 'Daily Reports', icon: FileSpreadsheet },
    {
      id: 'pending-verification',
      label: 'Pending Verification',
      icon: CheckCircle2,
      badge: pendingCount > 0 ? pendingCount : null
    },
    { id: 'period-reports', label: '15-Day Reports', icon: CalendarDays },
    { id: 'earnings', label: 'Profit and Loss', icon: TrendingUp },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'audit-logs', label: 'Audit Logs', icon: History },
    { id: 'system-settings', label: 'System Settings', icon: Settings },
    { id: 'admin-profile', label: 'Admin Profile', icon: UserCheck }
  ];

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 md:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`w-64 bg-white/95 border-r border-[#e6dcce] flex flex-col h-screen fixed inset-y-0 left-0 z-50 md:sticky md:top-0 backdrop-blur-xl transition-transform duration-300 ease-in-out shadow-sm ${
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 sm:p-5 border-b border-[#e6dcce] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-600 flex items-center justify-center shadow-md text-white font-black">
              <Zap className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
            </div>
            <div>
              <h1 className="font-heading font-bold text-[#1a1208] text-sm sm:text-base tracking-wide flex items-center gap-1">
                DELIVERY <span className="text-orange-600">PRO</span>
              </h1>
              <p className="text-[10px] text-slate-500 font-medium tracking-wider uppercase flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Admin Command
              </p>
            </div>
          </div>

          {/* Close button for Mobile Drawer */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation List */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id as NavTab)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-orange-500 text-white font-bold shadow-md shadow-orange-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-orange-50/60'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full animate-pulse tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-600 border border-rose-200'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Admin User Info & Logout Footer */}
        <div className="p-3.5 sm:p-4 border-t border-[#e6dcce] bg-[#fbf7ee]">
          <div className="flex items-center space-x-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-orange-100 border border-orange-200 flex items-center justify-center font-bold text-orange-700 text-xs shrink-0">
              {getInitials(adminProfile?.email || adminProfile?.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{adminProfile?.name || 'Administrator'}</p>
              <p className="text-[10px] text-slate-500 truncate font-mono">{adminProfile?.email}</p>
            </div>
          </div>

          <button
            onClick={() => logout()}
            className="w-full flex items-center justify-center space-x-2 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

