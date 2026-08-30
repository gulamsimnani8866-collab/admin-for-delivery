import React, { useState, useEffect } from 'react';
import { useAuth, AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminLayout } from './components/layout/AdminLayout';
import { NavTab } from './components/layout/Sidebar';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { ErrorBoundary } from './components/common/ErrorBoundary';

import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { UserDetailPage } from './pages/UserDetailPage';
import { DailyReportsPage } from './pages/DailyReportsPage';
import { PendingVerificationPage } from './pages/PendingVerificationPage';
import { PeriodReportsPage } from './pages/PeriodReportsPage';
import { EarningsPage } from './pages/EarningsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SystemSettingsPage } from './pages/SystemSettingsPage';
import { AdminProfilePage } from './pages/AdminProfilePage';

import {
  getAllUsers,
  getAllReports,
  getAllPayments,
  getAuditLogs,
  getSystemSettings,
  subscribeToReports,
  subscribeToUsers
} from './services/firebaseService';
import { UserProfile, DailyReport, PaymentRecord, AuditLog, SystemSettings } from './types';
import { DEFAULT_SETTINGS } from './services/calculationService';

const MainAppContent: React.FC = () => {
  const { currentUser, adminProfile, loading } = useAuth();

  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedUserForDetail, setSelectedUserForDetail] = useState<UserProfile | null>(null);

  // Data collections
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  const [dataLoading, setDataLoading] = useState<boolean>(true);

  const refreshData = async () => {
    setDataLoading(true);
    try {
      const [uList, rList, pList, aLogs, sysSettings] = await Promise.all([
        getAllUsers(),
        getAllReports(),
        getAllPayments(),
        getAuditLogs(),
        getSystemSettings()
      ]);
      setUsers(uList || []);
      setReports(rList || []);
      setPayments(pList || []);
      setLogs(aLogs || []);
      setSettings(sysSettings || DEFAULT_SETTINGS);
    } catch (e) {
      console.error('Data loading error', e);
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      refreshData();

      const unsubReports = subscribeToReports((updatedReports) => {
        setReports(updatedReports);
      });
      const unsubUsers = subscribeToUsers((updatedUsers) => {
        setUsers(updatedUsers);
      });

      return () => {
        unsubReports();
        unsubUsers();
      };
    }
  }, [currentUser]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <LoadingSpinner size="lg" text="Authenticating Firebase Identity..." />
      </div>
    );
  }

  // Enforce Admin Authentication Security
  if (!currentUser) {
    return <LoginPage />;
  }

  const pendingCount = (reports || []).filter(r => r.verificationStatus === 'pending').length;

  return (
    <AdminLayout
      currentTab={currentTab}
      onSelectTab={(tab) => {
        setCurrentTab(tab);
        setSelectedUserForDetail(null);
      }}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingCount={pendingCount}
    >
      {dataLoading ? (
        <LoadingSpinner size="md" text="Synchronizing Realtime Database..." />
      ) : (
        <>
          {selectedUserForDetail ? (
            <UserDetailPage
              user={selectedUserForDetail}
              reports={reports}
              payments={payments}
              onBack={() => setSelectedUserForDetail(null)}
              onNavigateTab={(tab) => {
                setCurrentTab(tab as NavTab);
                setSelectedUserForDetail(null);
              }}
              onRefresh={refreshData}
            />
          ) : (
            <>
              {currentTab === 'dashboard' && (
                <DashboardPage
                  users={users}
                  reports={reports}
                  payments={payments}
                  onNavigate={setCurrentTab}
                />
              )}

              {currentTab === 'users' && (
                <UserManagementPage
                  users={users}
                  reports={reports}
                  payments={payments}
                  onRefresh={refreshData}
                  onSelectUserForDetail={setSelectedUserForDetail}
                  searchQuery={searchQuery}
                />
              )}

              {currentTab === 'daily-reports' && (
                <DailyReportsPage
                  reports={reports}
                  users={users}
                  settings={settings}
                  onRefresh={refreshData}
                  searchQuery={searchQuery}
                />
              )}

              {currentTab === 'pending-verification' && (
                <PendingVerificationPage
                  reports={reports}
                  users={users}
                  onRefresh={refreshData}
                />
              )}

              {currentTab === 'period-reports' && (
                <PeriodReportsPage
                  users={users}
                  reports={reports}
                  payments={payments}
                  settings={settings}
                />
              )}

              {currentTab === 'earnings' && (
                <EarningsPage reports={reports} users={users} settings={settings} />
              )}

              {currentTab === 'payments' && (
                <PaymentsPage
                  payments={payments}
                  users={users}
                  reports={reports}
                  onRefresh={refreshData}
                  searchQuery={searchQuery}
                />
              )}

              {currentTab === 'audit-logs' && (
                <AuditLogsPage logs={logs} searchQuery={searchQuery} />
              )}

              {currentTab === 'system-settings' && (
                <SystemSettingsPage
                  settings={settings}
                  onSettingsUpdated={(newSet) => setSettings(newSet)}
                />
              )}

              {currentTab === 'admin-profile' && <AdminProfilePage />}
            </>
          )}
        </>
      )}
    </AdminLayout>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <MainAppContent />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
