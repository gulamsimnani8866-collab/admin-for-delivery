import React, { useState, useEffect, useRef } from 'react';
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
  getAllProfitLossCycles,
  subscribeToReports,
  subscribeToUsers,
  subscribeToProfitLossCycles,
  verifyReport
} from './services/firebaseService';
import { logAdminAction } from './services/auditService';
import { UserProfile, DailyReport, PaymentRecord, AuditLog, SystemSettings, ProfitLossCycle } from './types';
import { DEFAULT_SETTINGS, isAbsentReport } from './services/calculationService';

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
  const [profitLossCycles, setProfitLossCycles] = useState<ProfitLossCycle[]>([]);

  const [dataLoading, setDataLoading] = useState<boolean>(true);
  const autoVerifiedKeysRef = useRef<Set<string>>(new Set());
  const inFlightAutoVerifyKeysRef = useRef<Set<string>>(new Set());

  const applyInFlightAutoVerify = (list: DailyReport[]): DailyReport[] => {
    if (inFlightAutoVerifyKeysRef.current.size === 0) return list;
    return list.map(r => {
      const key = `${r.id}|${r.updatedAt || ''}`;
      if (r.verificationStatus === 'pending' && inFlightAutoVerifyKeysRef.current.has(key)) {
        return { ...r, verificationStatus: 'verified' };
      }
      return r;
    });
  };

  const refreshData = async () => {
    setDataLoading(true);
    try {
      const [uList, rList, pList, aLogs, sysSettings, plCycles] = await Promise.all([
        getAllUsers(),
        getAllReports(),
        getAllPayments(),
        getAuditLogs(),
        getSystemSettings(),
        getAllProfitLossCycles()
      ]);
      setUsers(uList || []);
      setReports(applyInFlightAutoVerify(rList || []));
      setPayments(pList || []);
      setLogs(aLogs || []);
      setSettings(sysSettings || DEFAULT_SETTINGS);
      setProfitLossCycles(plCycles || []);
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
        setReports(applyInFlightAutoVerify(updatedReports));
      });
      const unsubUsers = subscribeToUsers((updatedUsers) => {
        setUsers(updatedUsers);
      });
      const unsubCycles = subscribeToProfitLossCycles((updatedCycles) => {
        setProfitLossCycles(updatedCycles);
      });

      return () => {
        unsubReports();
        unsubUsers();
        unsubCycles();
      };
    }
  }, [currentUser]);

  // Automatically verify pending absent reports (0 total, 0 completed, 0 returns)
  useEffect(() => {
    if (!currentUser || reports.length === 0) return;

    const toVerify = reports.filter(r => {
      if (r.verificationStatus !== 'pending' || !isAbsentReport(r)) return false;
      const key = `${r.id}|${r.updatedAt || ''}`;
      return !autoVerifiedKeysRef.current.has(key);
    });

    if (toVerify.length === 0) return;

    const adminUid = adminProfile?.uid || currentUser.uid;
    const adminEmail = adminProfile?.email || currentUser.email || 'system';
    const verifiedAt = new Date().toISOString();

    const keysById = new Map<string, string>();
    toVerify.forEach(r => {
      const key = `${r.id}|${r.updatedAt || ''}`;
      autoVerifiedKeysRef.current.add(key);
      inFlightAutoVerifyKeysRef.current.add(key);
      keysById.set(r.id, key);
    });

    // Optimistically mark absent reports as verified to prevent UI flicker
    setReports(prev =>
      prev.map(r =>
        keysById.has(r.id)
          ? { ...r, verificationStatus: 'verified', verifiedAt, verifiedBy: adminUid, rejectionReason: undefined }
          : r
      )
    );

    Promise.allSettled(
      toVerify.map(async r => {
        const key = keysById.get(r.id)!;
        try {
          await verifyReport(r.id, r.userId, adminUid);
          await logAdminAction(
            adminUid,
            adminEmail,
            'REPORT_VERIFIED',
            r.id,
            `${r.userName} (${r.date})`,
            { autoVerified: true, reason: 'Absent day (0 parcels)', earnings: 0, completedParcels: 0 }
          );
        } catch (err) {
          console.warn('Auto-verify absent report error:', r.id, err);
          autoVerifiedKeysRef.current.delete(key);
        } finally {
          inFlightAutoVerifyKeysRef.current.delete(key);
        }
      })
    ).then(() => {
      getAuditLogs().then(aLogs => setLogs(aLogs || [])).catch(() => {});
    });
  }, [reports, currentUser, adminProfile]);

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

  const pendingCount = (reports || []).filter(
    r => r.verificationStatus === 'pending' && !isAbsentReport(r)
  ).length;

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
                <EarningsPage
                  reports={reports}
                  users={users}
                  settings={settings}
                  cycles={profitLossCycles}
                  searchQuery={searchQuery}
                  onCyclesChange={setProfitLossCycles}
                />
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
