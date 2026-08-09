import React, { useState } from 'react';
import { Sidebar, NavTab } from './Sidebar';
import { Header } from './Header';

interface AdminLayoutProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingCount?: number;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  pendingCount = 0,
  children
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getTabTitle = (tab: NavTab): string => {
    switch (tab) {
      case 'dashboard': return 'Dashboard Overview';
      case 'users': return 'User & Delivery Partner Management';
      case 'daily-reports': return 'Daily Reports Master Directory';
      case 'pending-verification': return 'Pending Report Verification Queue';
      case 'period-reports': return '15-Day Reporting Periods & Summaries';
      case 'earnings': return 'Earnings & Tier Calculations';
      case 'payments': return 'Payment Management & Approvals';
      case 'audit-logs': return 'Security & Admin Audit Logs';
      case 'system-settings': return 'System Settings & Config';
      case 'admin-profile': return 'Admin Profile & Security';
      default: return 'Admin Portal';
    }
  };

  return (
    <div className="min-h-screen flex bg-[#fbf7ee] text-[#1a1208] font-sans selection:bg-orange-500 selection:text-white">
      <Sidebar
        currentTab={currentTab}
        onSelectTab={onSelectTab}
        pendingCount={pendingCount}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          title={getTabTitle(currentTab)}
          isMobileMenuOpen={isMobileMenuOpen}
          onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        />
        <main className="flex-1 p-3 sm:p-5 md:p-6 overflow-y-auto min-w-0">{children}</main>
      </div>
    </div>
  );
};

