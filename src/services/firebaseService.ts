import { ref, get, set, update, remove, push } from 'firebase/database';
import { db } from '../config/firebase';
import { UserProfile, DailyReport, PaymentRecord, AuditLog, SystemSettings, AdminProfile } from '../types';
import { DEFAULT_SETTINGS, calculateEarnings } from './calculationService';

// Local storage backup keys
const STORAGE_KEYS = {
  USERS: 'dprs_admin_users',
  REPORTS: 'dprs_admin_reports',
  PAYMENTS: 'dprs_admin_payments',
  AUDIT: 'dprs_admin_audit',
  SETTINGS: 'dprs_admin_settings'
};

// Clear any previous demo mock data from localStorage
try {
  localStorage.removeItem(STORAGE_KEYS.USERS);
  localStorage.removeItem(STORAGE_KEYS.REPORTS);
  localStorage.removeItem(STORAGE_KEYS.PAYMENTS);
  localStorage.removeItem(STORAGE_KEYS.AUDIT);
} catch (e) {
  // Ignore
}

function getLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('LocalStorage write error', e);
  }
}

/* ========================================================================
   ADMIN PROFILE (/admins/{uid})
   ======================================================================== */
export async function getAdminProfile(uid: string): Promise<AdminProfile | null> {
  try {
    const snapshot = await get(ref(db, `admins/${uid}`));
    if (snapshot.exists()) {
      return snapshot.val() as AdminProfile;
    }
  } catch (e) {
    console.warn('Firebase getAdminProfile error:', e);
  }
  return null;
}

export async function createOrUpdateAdminProfile(admin: AdminProfile): Promise<void> {
  // IMPORTANT SECURITY RULE: NEVER store password in Firebase Realtime Database
  const sanitizeAdmin = {
    uid: admin.uid,
    email: admin.email,
    name: admin.name || admin.email?.split('@')[0] || 'Admin User',
    role: 'admin',
    accountStatus: 'active',
    createdAt: admin.createdAt || new Date().toISOString(),
    lastLoginAt: new Date().toISOString()
  };

  try {
    await set(ref(db, `admins/${admin.uid}`), sanitizeAdmin);
  } catch (e) {
    console.warn('Firebase createOrUpdateAdminProfile error:', e);
  }
}

/* ========================================================================
   SYSTEM SETTINGS (/systemSettings)
   ======================================================================== */
export async function getSystemSettings(): Promise<SystemSettings> {
  try {
    const snapshot = await get(ref(db, 'systemSettings'));
    if (snapshot.exists()) {
      return snapshot.val() as SystemSettings;
    }
  } catch (e) {
    console.warn('Firebase getSystemSettings error:', e);
  }
  return getLocal<SystemSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
}

export async function updateSystemSettings(settings: SystemSettings, adminUid: string): Promise<void> {
  const updated = {
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: adminUid
  };
  try {
    await set(ref(db, 'systemSettings'), updated);
  } catch (e) {
    console.warn('Firebase updateSystemSettings error:', e);
  }
  setLocal(STORAGE_KEYS.SETTINGS, updated);
}

/* ========================================================================
   USER MANAGEMENT (/users/{uid})
   ======================================================================== */
export async function getAllUsers(): Promise<UserProfile[]> {
  try {
    const snapshot = await get(ref(db, 'users'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      return Object.values(val) as UserProfile[];
    }
    return [];
  } catch (e) {
    console.warn('Firebase getAllUsers error:', e);
    return getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  }
}

export async function createUserProfile(user: UserProfile): Promise<void> {
  try {
    await set(ref(db, `users/${user.uid}`), user);
  } catch (e) {
    console.warn('Firebase createUserProfile error:', e);
  }
  const users = getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  const updated = [user, ...users.filter(u => u.uid !== user.uid)];
  setLocal(STORAGE_KEYS.USERS, updated);
}

export async function updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<void> {
  try {
    await update(ref(db, `users/${uid}`), updates);
  } catch (e) {
    console.warn('Firebase updateUserProfile error:', e);
  }
  const users = getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  const updated = users.map(u => u.uid === uid ? { ...u, ...updates } : u);
  setLocal(STORAGE_KEYS.USERS, updated);
}

export async function toggleUserStatus(uid: string, status: 'active' | 'disabled'): Promise<void> {
  await updateUserProfile(uid, { accountStatus: status });
}

/* ========================================================================
   DAILY REPORTS MANAGEMENT (/reports/{userId}/{reportId})
   ======================================================================== */
export async function getAllReports(): Promise<DailyReport[]> {
  try {
    const snapshot = await get(ref(db, 'reports'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      const list: DailyReport[] = [];
      Object.keys(val).forEach(userKey => {
        const userReports = val[userKey];
        if (typeof userReports === 'object' && userReports !== null) {
          Object.values(userReports).forEach((r: any) => list.push(r));
        }
      });
      return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    return [];
  } catch (e) {
    console.warn('Firebase getAllReports error:', e);
    return getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  }
}

export async function verifyReport(reportId: string, userId: string, adminUid: string): Promise<void> {
  const updates = {
    verificationStatus: 'verified' as const,
    verifiedAt: new Date().toISOString(),
    verifiedBy: adminUid,
    rejectionReason: undefined
  };
  try {
    await update(ref(db, `reports/${userId}/${reportId}`), updates);
  } catch (e) {
    console.warn('Firebase verifyReport error:', e);
  }
  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

export async function rejectReport(reportId: string, userId: string, adminUid: string, reason: string): Promise<void> {
  const updates = {
    verificationStatus: 'rejected' as const,
    verifiedAt: new Date().toISOString(),
    verifiedBy: adminUid,
    rejectionReason: reason
  };
  try {
    await update(ref(db, `reports/${userId}/${reportId}`), updates);
  } catch (e) {
    console.warn('Firebase rejectReport error:', e);
  }
  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

/**
 * Requirement 12: If a report is edited, automatically change verificationStatus to 'pending'
 */
export async function updateReportData(
  reportId: string,
  userId: string,
  data: Partial<DailyReport>,
  settings: SystemSettings = DEFAULT_SETTINGS
): Promise<void> {
  const completed = data.completedParcels !== undefined ? data.completedParcels : 0;
  const { rate, totalEarnings } = calculateEarnings(completed, settings);

  const updates: Partial<DailyReport> = {
    ...data,
    appliedRate: rate,
    earnings: totalEarnings,
    verificationStatus: 'pending', // AUTOMATICALLY RESETS TO PENDING UPON EDIT
    verifiedAt: undefined,
    verifiedBy: undefined,
    rejectionReason: undefined,
    updatedAt: new Date().toISOString()
  };

  try {
    await update(ref(db, `reports/${userId}/${reportId}`), updates);
  } catch (e) {
    console.warn('Firebase updateReportData error:', e);
  }

  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

export async function deleteReport(reportId: string, userId: string): Promise<void> {
  try {
    await remove(ref(db, `reports/${userId}/${reportId}`));
  } catch (e) {
    console.warn('Firebase deleteReport error:', e);
  }
  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  setLocal(STORAGE_KEYS.REPORTS, reports.filter(r => r.id !== reportId));
}

/* ========================================================================
   PAYMENTS MANAGEMENT (/payments/{userId}/{periodKey})
   ======================================================================== */
export async function getAllPayments(): Promise<PaymentRecord[]> {
  try {
    const snapshot = await get(ref(db, 'payments'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      const list: PaymentRecord[] = [];
      Object.keys(val).forEach(uKey => {
        Object.values(val[uKey] || {}).forEach((p: any) => list.push(p));
      });
      return list;
    }
    return [];
  } catch (e) {
    console.warn('Firebase getAllPayments error:', e);
    return getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  }
}

export async function updatePaymentStatus(
  paymentId: string,
  userId: string,
  periodKey: string,
  updates: Partial<PaymentRecord>,
  adminUid: string
): Promise<void> {
  const payload = {
    ...updates,
    updatedAt: new Date().toISOString(),
    updatedBy: adminUid
  };

  try {
    await update(ref(db, `payments/${userId}/${periodKey}`), payload);
  } catch (e) {
    console.warn('Firebase updatePaymentStatus error:', e);
  }

  const payments = getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  const existingIdx = payments.findIndex(p => p.id === paymentId || (p.userId === userId && p.periodKey === periodKey));
  
  if (existingIdx >= 0) {
    payments[existingIdx] = { ...payments[existingIdx], ...payload };
  } else {
    payments.push({
      id: paymentId,
      userId,
      userName: updates.userName || 'Delivery User',
      userEmail: updates.userEmail || '',
      periodKey,
      periodName: updates.periodName || periodKey,
      completedParcels: updates.completedParcels || 0,
      totalEarnings: updates.totalEarnings || 0,
      status: updates.status || 'pending',
      ...payload
    });
  }
  setLocal(STORAGE_KEYS.PAYMENTS, payments);
}

/* ========================================================================
   AUDIT LOGS (/auditLogs/{logId})
   ======================================================================== */
export async function getAuditLogs(): Promise<AuditLog[]> {
  try {
    const snapshot = await get(ref(db, 'auditLogs'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      return (Object.values(val) as AuditLog[]).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    }
    return [];
  } catch (e) {
    console.warn('Firebase getAuditLogs error:', e);
    return getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT, []);
  }
}

export async function addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> {
  const newLog: AuditLog = {
    ...log,
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString()
  };

  try {
    await push(ref(db, 'auditLogs'), newLog);
  } catch (e) {
    console.warn('Firebase addAuditLog error:', e);
  }

  const logs = getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT, []);
  setLocal(STORAGE_KEYS.AUDIT, [newLog, ...logs]);
}
