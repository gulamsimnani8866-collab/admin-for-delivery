import { ref, get, set, update, remove, push, onValue } from 'firebase/database';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { app, db } from '../config/firebase';
import { UserProfile, DailyReport, PaymentRecord, AuditLog, SystemSettings, AdminProfile, VerificationStatus, PaymentInfo, AdminPaymentInput, ProfitLossCycle } from '../types';
import { DEFAULT_SETTINGS, calculateEarnings, getPeriodKeyForDate } from './calculationService';


// Local storage backup keys
const STORAGE_KEYS = {
  USERS: 'dprs_admin_users',
  REPORTS: 'dprs_admin_reports',
  PAYMENTS: 'dprs_admin_payments',
  AUDIT: 'dprs_admin_audit',
  SETTINGS: 'dprs_admin_settings',
  PROFIT_LOSS: 'dprs_admin_profit_loss_cycles',
  PROFIT_LOSS_MASTER_NAMES: 'dprs_admin_pl_master_names'
};

const reportPathsMap = new Map<string, string>();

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
/* ========================================================================
   USER MANAGEMENT (/users/{uid})
   ======================================================================== */
export async function getAllUsers(): Promise<UserProfile[]> {
  try {
    const usersMap: Record<string, UserProfile> = {};

    // 1. Fetch from /users node
    const snapshot = await get(ref(db, 'users'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      Object.values(val).forEach((u: any) => {
        if (u && (u.uid || u.userId || u.id)) {
          const key = u.uid || u.userId || u.id;
          usersMap[key] = {
            uid: key,
            userId: u.userId || key,
            employeeId: u.employeeId || u.userId || key,
            displayIdentity: u.displayIdentity || u.userId || key,
            email: u.email || `${key.substring(0, 8)}@partner.com`,
            name: u.name || u.userName || `Partner (${key.substring(0, 6)})`,
            mobile: u.mobile || u.phone || '',
            password: u.password || '',
            hubName: u.hubName || '',
            deliveryPartner: u.deliveryPartner || u.companyName || u.deliveryPartnerCompany || 'Flipkart',
            role: 'user',
            accountStatus: u.accountStatus || u.status || 'active',
            createdAt: u.createdAt || new Date().toISOString()
          };
        }
      });
    }

    // 2. Fetch all reports to discover any UIDs not explicitly in /users
    const reports = await getAllReports();
    reports.forEach(r => {
      if (r.userId && !usersMap[r.userId]) {
        usersMap[r.userId] = {
          uid: r.userId,
          userId: r.userId,
          email: r.userEmail || `${r.userId.substring(0, 8)}@partner.com`,
          name: r.userName || `Partner (${r.userId.substring(0, 6)})`,
          mobile: '',
          role: 'user',
          accountStatus: 'active',
          createdAt: r.createdAt || new Date().toISOString(),
          totalReports: 0,
          verifiedReports: 0,
          pendingReports: 0,
          totalCompletedParcels: 0,
          totalReturns: 0,
          totalEarnings: 0,
          totalPaid: 0
        };
      }
    });

    const userList = Object.values(usersMap);
    if (userList.length > 0) {
      setLocal(STORAGE_KEYS.USERS, userList);
      return userList;
    }
    return getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  } catch (e) {
    console.warn('Firebase getAllUsers error:', e);
    return getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  }
}

export function sanitizeDbKey(key: string): string {
  if (!key) return `usr_${Date.now()}`;
  return String(key).trim().replace(/[.#$[\]]/g, '_');
}

export async function createUserProfile(user: UserProfile): Promise<void> {
  const rawKey = user.userId || user.uid || `usr_${Date.now()}`;
  const dbKey = sanitizeDbKey(rawKey);

  const profileToSave: UserProfile = {
    ...user,
    uid: dbKey,
    userId: user.userId || dbKey
  };

  try {
    await set(ref(db, `users/${dbKey}`), profileToSave);
  } catch (e: any) {
    console.error('Firebase createUserProfile error:', e);
    throw new Error(e?.message || 'Failed to save user in Firebase database.');
  }

  const users = getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  const updated = [profileToSave, ...users.filter(u => u.uid !== dbKey && u.userId !== profileToSave.userId)];
  setLocal(STORAGE_KEYS.USERS, updated);
}

export async function updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<void> {
  const dbKey = sanitizeDbKey(uid);
  try {
    await update(ref(db, `users/${dbKey}`), updates);
  } catch (e: any) {
    console.error('Firebase updateUserProfile error:', e);
    throw new Error(e?.message || 'Failed to update user in Firebase database.');
  }

  const users = getLocal<UserProfile[]>(STORAGE_KEYS.USERS, []);
  const updated = users.map(u => (u.uid === dbKey || u.userId === uid || u.uid === uid) ? { ...u, ...updates } : u);
  setLocal(STORAGE_KEYS.USERS, updated);
}

/**
 * Requirement: Simple direct Realtime Database user authentication helper for user panel.
 * Reads /users/{userId} directly from Firebase Realtime Database and checks entered password.
 */
export async function verifyUserLogin(userId: string, pass: string): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
  try {
    const cleanId = userId.trim();
    if (!cleanId || !pass) {
      return { success: false, message: 'Please enter both User ID and Password.' };
    }

    const dbKey = sanitizeDbKey(cleanId);
    const snapshot = await get(ref(db, `users/${dbKey}`));

    let userVal: UserProfile | null = snapshot.exists() ? (snapshot.val() as UserProfile) : null;

    // Fallback search across all /users if direct key lookup misses
    if (!userVal) {
      const allUsersSnap = await get(ref(db, 'users'));
      if (allUsersSnap.exists()) {
        const val = allUsersSnap.val();
        const found = Object.values(val).find((u: any) =>
          u && (u.userId === cleanId || u.uid === cleanId || u.email === cleanId || u.employeeId === cleanId)
        ) as UserProfile | undefined;
        if (found) userVal = found;
      }
    }

    if (!userVal) {
      return { success: false, message: 'Invalid User ID or User account not found.' };
    }

    if (userVal.accountStatus === 'disabled') {
      return { success: false, message: 'Account is disabled. Contact Admin.' };
    }

    if (userVal.password && userVal.password !== pass) {
      return { success: false, message: 'Invalid Password. Please check your credentials.' };
    }

    return { success: true, user: userVal };
  } catch (e: any) {
    console.error('verifyUserLogin error:', e);
    return { success: false, message: e.message || 'Database access error.' };
  }
}

export async function toggleUserStatus(uid: string, status: 'active' | 'disabled'): Promise<void> {
  await updateUserProfile(uid, { accountStatus: status });
}

export function subscribeToUsers(callback: (users: UserProfile[]) => void): () => void {
  try {
    const usersRef = ref(db, 'users');
    const unsub = onValue(usersRef, async () => {
      const uList = await getAllUsers();
      callback(uList);
    }, (err: any) => {
      console.warn('Firebase subscribeToUsers error:', err);
    });
    return unsub;
  } catch (e: any) {
    console.warn('Firebase subscribeToUsers setup error:', e);
    return () => {};
  }
}

/* ========================================================================
   DAILY REPORTS MANAGEMENT (/dailyReports/{userId}/{dateKey} & /reports/{userId}/{reportId})
   ======================================================================== */
export async function getAllReports(): Promise<DailyReport[]> {
  try {
    // Fetch user map for resolving user names and emails
    const userMap: Record<string, { name: string; email: string }> = {};
    try {
      const usersSnap = await get(ref(db, 'users'));
      if (usersSnap.exists()) {
        const uVal = usersSnap.val();
        Object.values(uVal).forEach((u: any) => {
          if (u && (u.uid || u.userId)) {
            const key = u.uid || u.userId;
            userMap[key] = { name: u.name || u.userName || u.email?.split('@')[0] || 'User', email: u.email || '' };
          }
        });
      }
    } catch (e: any) {
      // Ignore user lookup error
    }

    const reportMap = new Map<string, DailyReport>();

    // Helper function to normalize raw report object from Firebase
    const processRawReport = (raw: any, parentUid?: string, nodeKey?: string, currentPath?: string) => {
      if (!raw || typeof raw !== 'object') return;

      const uid = raw.uid || raw.userId || raw.user_id || raw.partnerId || parentUid || '';
      if (!uid) return;

      const date = raw.date || (nodeKey && /^\d{4}-\d{2}-\d{2}$/.test(nodeKey) ? nodeKey : '') || (raw.createdAt ? String(raw.createdAt).substring(0, 10) : '');
      const reportId = raw.id || raw.reportId || (nodeKey && parentUid ? `${parentUid}_${nodeKey}` : (nodeKey || `${uid}_${date || Date.now()}`));

      const completedParcels = Number(raw.completedParcels ?? raw.completed ?? raw.deliveredParcels ?? raw.delivered ?? 0);
      const returnParcels = Number(raw.returnParcels ?? raw.returns ?? raw.return_parcels ?? 0);
      const totalParcels = Number(raw.totalParcels ?? raw.total ?? (completedParcels + returnParcels));
      const appliedRate = Number(raw.appliedRate ?? raw.rateApplied ?? raw.rate ?? 16);
      const earnings = Number(raw.earnings ?? raw.earning ?? raw.totalEarnings ?? (completedParcels * appliedRate));
      const status: VerificationStatus = (raw.status || raw.verificationStatus || 'pending') as VerificationStatus;

      const userName = raw.userName || raw.name || userMap[uid]?.name || `Partner (${uid.substring(0, 6)})`;
      const userEmail = raw.userEmail || raw.email || userMap[uid]?.email || `${uid.substring(0, 8)}@partner.com`;
      const periodKey = raw.periodKey || (date ? getPeriodKeyForDate(date) : '2026-08-P1');

      const report: DailyReport = {
        id: reportId,
        userId: uid,
        userName,
        userEmail,
        date: date || new Date().toISOString().substring(0, 10),
        totalParcels,
        completedParcels,
        returnParcels,
        appliedRate,
        earnings,
        screenshotUrl: raw.screenshotUrl || raw.proofUrl || raw.image || raw.screenshot || '',
        verificationStatus: status,
        rejectionReason: raw.rejectionReason || raw.rejectReason || undefined,
        verifiedAt: raw.verifiedAt || undefined,
        verifiedBy: raw.verifiedBy || undefined,
        createdAt: raw.createdAt || raw.submittedAt || (date ? `${date}T00:00:00.000Z` : new Date().toISOString()),
        updatedAt: raw.updatedAt || raw.submittedAt || new Date().toISOString(),
        periodKey
      };

      reportMap.set(reportId, report);
      if (currentPath) {
        reportPathsMap.set(reportId, currentPath);
      }
    };

    // Helper to determine if an object looks like a report object
    const isReportObject = (obj: any): boolean => {
      if (!obj || typeof obj !== 'object') return false;
      const reportKeys = ['completedParcels', 'returnParcels', 'totalParcels', 'earnings', 'earning', 'status', 'verificationStatus', 'completed', 'delivered', 'date', 'screenshotUrl', 'proofUrl'];
      if (reportKeys.some(k => k in obj)) return true;

      const values = Object.values(obj);
      if (values.length > 0 && values.every(v => v === null || typeof v !== 'object')) {
        return true;
      }
      return false;
    };

    // Recursive tree parsing for any structure
    const traverseNode = (nodeVal: any, basePath: string, parentUid?: string) => {
      if (!nodeVal || typeof nodeVal !== 'object') return;

      if (isReportObject(nodeVal)) {
        const pathParts = basePath.split('/');
        const nodeKey = pathParts[pathParts.length - 1];
        processRawReport(nodeVal, parentUid, nodeKey, basePath);
        return;
      }

      Object.keys(nodeVal).forEach(key => {
        const childVal = nodeVal[key];
        if (!childVal || typeof childVal !== 'object') return;

        const currentPath = `${basePath}/${key}`;
        if (isReportObject(childVal)) {
          const inferredUid = parentUid || (key.length > 10 ? key : undefined);
          processRawReport(childVal, inferredUid, key, currentPath);
        } else {
          traverseNode(childVal, currentPath, parentUid || key);
        }
      });
    };

    // Query 'dailyReports' node
    try {
      const dailySnap = await get(ref(db, 'dailyReports'));
      if (dailySnap.exists()) {
        traverseNode(dailySnap.val(), 'dailyReports');
      }
    } catch (e: any) {
      console.warn('Firebase dailyReports fetch notice:', e);
    }

    // Query 'reports' node (fallback / legacy)
    try {
      const reportsSnap = await get(ref(db, 'reports'));
      if (reportsSnap.exists()) {
        traverseNode(reportsSnap.val(), 'reports');
      }
    } catch (e: any) {
      console.warn('Firebase reports fetch notice:', e);
    }

    const list = Array.from(reportMap.values());
    list.sort((a, b) => new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime());

    if (list.length > 0) {
      setLocal(STORAGE_KEYS.REPORTS, list);
      return list;
    }
    return getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  } catch (e: any) {
    console.warn('Firebase getAllReports error:', e);
    return getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  }
}

export function subscribeToReports(callback: (reports: DailyReport[]) => void): () => void {
  try {
    const dailyRef = ref(db, 'dailyReports');
    const unsubDaily = onValue(dailyRef, async () => {
      const rList = await getAllReports();
      callback(rList);
    }, (e: any) => console.warn('subscribeToReports daily error:', e));

    const reportsRef = ref(db, 'reports');
    const unsubReports = onValue(reportsRef, async () => {
      const rList = await getAllReports();
      callback(rList);
    }, (e: any) => console.warn('subscribeToReports legacy error:', e));

    return () => {
      unsubDaily();
      unsubReports();
    };
  } catch (e: any) {
    console.warn('Firebase subscribeToReports setup error:', e);
    return () => {};
  }
}

async function getExistingReportRefs(userId: string, reportId: string, dateKey: string): Promise<string[]> {
  const rememberedPath = reportPathsMap.get(reportId);
  const candidates = Array.from(new Set([
    rememberedPath,
    `dailyReports/${userId}/${dateKey}`,
    `dailyReports/${userId}/${reportId}`,
    `reports/${userId}/${reportId}`,
    `reports/${userId}/${dateKey}`,
    `dailyReports/${reportId}`,
    `reports/${reportId}`
  ])).filter((p): p is string => Boolean(p));

  const existingPaths: string[] = [];

  for (const path of candidates) {
    try {
      const snap = await get(ref(db, path));
      if (snap.exists()) {
        existingPaths.push(path);
      }
    } catch {
      // Ignore read errors
    }
  }

  if (existingPaths.length === 0) {
    existingPaths.push(rememberedPath || `dailyReports/${userId}/${dateKey || reportId}`);
  }

  return existingPaths;
}

export async function verifyReport(reportId: string, userId: string, adminUid: string): Promise<void> {
  const updates = {
    verificationStatus: null,
    status: 'verified',
    verifiedAt: new Date().toISOString(),
    verifiedBy: adminUid,
    rejectionReason: null
  };

  const dateKey = reportId.includes('_') ? reportId.split('_').pop() || reportId : reportId;

  try {
    const paths = await getExistingReportRefs(userId, reportId, dateKey);
    const promises = paths.map(path => update(ref(db, path), updates));
    await Promise.allSettled(promises);
  } catch (e) {
    console.warn('Firebase verifyReport error:', e);
  }

  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates, verificationStatus: 'verified' as const } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

export async function rejectReport(reportId: string, userId: string, adminUid: string, reason: string): Promise<void> {
  const updates = {
    verificationStatus: null,
    status: 'rejected',
    verifiedAt: new Date().toISOString(),
    verifiedBy: adminUid,
    rejectionReason: reason
  };

  const dateKey = reportId.includes('_') ? reportId.split('_').pop() || reportId : reportId;

  try {
    const paths = await getExistingReportRefs(userId, reportId, dateKey);
    const promises = paths.map(path => update(ref(db, path), updates));
    await Promise.allSettled(promises);
  } catch (e) {
    console.warn('Firebase rejectReport error:', e);
  }

  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates, verificationStatus: 'rejected' as const } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

/**
 * Requirement 12: If a report is edited, automatically change status to 'pending'
 */
export async function updateReportData(
  reportId: string,
  userId: string,
  data: Partial<DailyReport>,
  settings: SystemSettings = DEFAULT_SETTINGS
): Promise<void> {
  const completed = data.completedParcels !== undefined ? data.completedParcels : 0;
  const { rate, totalEarnings } = calculateEarnings(completed, settings);

  const updates: any = {
    ...data,
    appliedRate: rate,
    rateApplied: rate,
    earnings: totalEarnings,
    earning: totalEarnings,
    verificationStatus: null,
    status: 'pending',
    verifiedAt: null,
    verifiedBy: null,
    rejectionReason: null,
    updatedAt: new Date().toISOString()
  };

  const dateKey = reportId.includes('_') ? reportId.split('_').pop() || reportId : reportId;

  try {
    const paths = await getExistingReportRefs(userId, reportId, dateKey);
    const promises = paths.map(path => update(ref(db, path), updates));
    await Promise.allSettled(promises);
  } catch (e) {
    console.warn('Firebase updateReportData error:', e);
  }

  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  const updated = reports.map(r => r.id === reportId ? { ...r, ...updates, verificationStatus: 'pending' as const } : r);
  setLocal(STORAGE_KEYS.REPORTS, updated);
}

export async function deleteReport(reportId: string, userId: string): Promise<void> {
  const dateKey = reportId.includes('_') ? reportId.split('_').pop() || reportId : reportId;

  try {
    const paths = await getExistingReportRefs(userId, reportId, dateKey);
    const promises = paths.map(path => remove(ref(db, path)));
    await Promise.allSettled(promises);
  } catch (e) {
    console.warn('Firebase deleteReport error:', e);
  }

  const reports = getLocal<DailyReport[]>(STORAGE_KEYS.REPORTS, []);
  setLocal(STORAGE_KEYS.REPORTS, reports.filter(r => r.id !== reportId));
}

/* ========================================================================
   PAYMENTS MANAGEMENT (/payments/{userId}/{periodKey})
   ======================================================================== */

/**
 * Upload screenshot to Cloudinary using unsigned upload preset
 * Cloud Name: qdrawmyb
 * Upload Preset: delivery_screenshots
 */
export async function uploadToCloudinary(file: File): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'qdrawmyb';
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'delivery_screenshots';
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const response = await fetch(url, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `Cloudinary upload failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.secure_url || data.url;
}

export async function submitAdminPayment(input: AdminPaymentInput): Promise<PaymentInfo> {
  let proofUrl = '';

  if (input.proofFile) {
    try {
      // 1. Primary: Upload to Cloudinary (qdrawmyb / delivery_screenshots)
      proofUrl = await uploadToCloudinary(input.proofFile);
    } catch (cloudinaryErr) {
      console.warn('Cloudinary upload notice, attempting Firebase Storage fallback:', cloudinaryErr);
      try {
        // 2. Fallback: Upload to Firebase Storage
        const storage = getStorage(app);
        const fileRef = storageRef(storage, `payment_proofs/${input.uid}/${input.cycleId}_${Date.now()}`);
        await uploadBytes(fileRef, input.proofFile);
        proofUrl = await getDownloadURL(fileRef);
      } catch (storageErr) {
        console.error('Firebase Storage upload error:', storageErr);
        throw new Error('Failed to upload payment proof screenshot to Cloudinary or Firebase Storage.');
      }
    }
  }

  const paymentPayload: PaymentInfo = {
    cycleId: input.cycleId,
    uid: input.uid,
    paidAmount: Number(input.paidAmount) || 0,
    paymentDate: input.paymentDate,
    paymentMethod: input.paymentMethod,
    transactionId: input.transactionId,
    paymentProofUrl: proofUrl || undefined,
    paymentStatus: 'completed',
    updatedAt: new Date().toISOString(),
    updatedBy: input.adminId
  };

  // Write payload to Realtime Database path /payments/{uid}/{cycleId}
  const paymentDbRef = ref(db, `payments/${input.uid}/${input.cycleId}`);
  await set(paymentDbRef, paymentPayload);

  // Update local cache
  const payments = getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  const existingIdx = payments.findIndex(p => p.userId === input.uid && (p.periodKey === input.cycleId || p.id === `pay_${input.uid}_${input.cycleId}`));
  const rec: PaymentRecord = {
    id: `pay_${input.uid}_${input.cycleId}`,
    userId: input.uid,
    userName: 'Partner',
    userEmail: '',
    periodKey: input.cycleId,
    periodName: input.cycleId,
    completedParcels: 0,
    totalEarnings: input.paidAmount,
    paidAmount: input.paidAmount,
    status: 'completed',
    paymentStatus: 'completed',
    paymentDate: input.paymentDate,
    paymentReference: input.transactionId,
    transactionId: input.transactionId,
    paymentMethod: input.paymentMethod,
    paymentProofUrl: proofUrl || undefined,
    updatedAt: paymentPayload.updatedAt,
    updatedBy: paymentPayload.updatedBy
  };

  if (existingIdx >= 0) {
    payments[existingIdx] = { ...payments[existingIdx], ...rec };
  } else {
    payments.push(rec);
  }
  setLocal(STORAGE_KEYS.PAYMENTS, payments);

  return paymentPayload;
}

export async function getAllPayments(): Promise<PaymentRecord[]> {
  try {
    const snapshot = await get(ref(db, 'payments'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      const list: PaymentRecord[] = [];
      Object.keys(val).forEach(uKey => {
        const userObj = val[uKey];
        if (userObj && typeof userObj === 'object') {
          Object.keys(userObj).forEach(pKey => {
            const p = userObj[pKey];
            if (p && typeof p === 'object') {
              const paidAmt = p.paidAmount !== undefined ? p.paidAmount : (p.totalEarnings || 0);
              const status = p.paymentStatus || p.status || 'pending';
              const transactionId = p.transactionId || p.paymentReference || '';
              const paymentProofUrl = p.paymentProofUrl || p.proofUrl || p.screenshotUrl || '';
              list.push({
                id: p.id || `pay_${uKey}_${pKey}`,
                userId: p.uid || uKey,
                userName: p.userName || 'Delivery User',
                userEmail: p.userEmail || '',
                periodKey: p.cycleId || pKey,
                periodName: p.periodName || p.cycleId || pKey,
                completedParcels: p.completedParcels || 0,
                totalEarnings: p.totalEarnings || paidAmt,
                paidAmount: paidAmt,
                status: status,
                paymentStatus: status,
                paymentDate: p.paymentDate || null,
                paymentReference: transactionId,
                transactionId: transactionId,
                paymentMethod: p.paymentMethod || null,
                paymentProofUrl: paymentProofUrl || null,
                notes: p.notes || '',
                updatedAt: p.updatedAt || new Date().toISOString(),
                updatedBy: p.updatedBy || 'admin'
              });
            }
          });
        }
      });
      return list;
    }
    return getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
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

/* ========================================================================
   PROFIT & LOSS BILLING CYCLES (/profitLossCycles/{cycleId})
   ======================================================================== */
function sortProfitLossCycles(list: ProfitLossCycle[]): ProfitLossCycle[] {
  return [...list].sort((a, b) => {
    const dateCmp = (b.paymentDate || '').localeCompare(a.paymentDate || '');
    if (dateCmp !== 0) return dateCmp;
    return (b.periodKey || '').localeCompare(a.periodKey || '');
  });
}

export async function getAllProfitLossCycles(): Promise<ProfitLossCycle[]> {
  try {
    const snapshot = await get(ref(db, 'profitLossCycles'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      const list = sortProfitLossCycles(
        Object.values(val).filter((c): c is ProfitLossCycle => Boolean(c && typeof c === 'object' && (c as ProfitLossCycle).id))
      );
      setLocal(STORAGE_KEYS.PROFIT_LOSS, list);
      return list;
    }
    return sortProfitLossCycles(getLocal<ProfitLossCycle[]>(STORAGE_KEYS.PROFIT_LOSS, []));
  } catch (e) {
    console.warn('Firebase getAllProfitLossCycles error:', e);
    return sortProfitLossCycles(getLocal<ProfitLossCycle[]>(STORAGE_KEYS.PROFIT_LOSS, []));
  }
}

export function subscribeToProfitLossCycles(callback: (cycles: ProfitLossCycle[]) => void): () => void {
  try {
    const cyclesRef = ref(db, 'profitLossCycles');
    return onValue(
      cyclesRef,
      (snapshot: any) => {
        if (snapshot.exists()) {
          const val = snapshot.val();
          const list = sortProfitLossCycles(
            Object.values(val).filter((c): c is ProfitLossCycle => Boolean(c && typeof c === 'object' && (c as ProfitLossCycle).id))
          );
          setLocal(STORAGE_KEYS.PROFIT_LOSS, list);
          callback(list);
        } else {
          callback(sortProfitLossCycles(getLocal<ProfitLossCycle[]>(STORAGE_KEYS.PROFIT_LOSS, [])));
        }
      },
      (err: any) => {
        console.warn('Firebase subscribeToProfitLossCycles error:', err);
      }
    );
  } catch (e: any) {
    console.warn('Firebase subscribeToProfitLossCycles setup error:', e);
    return () => {};
  }
}

export async function saveProfitLossCycle(
  cycle: ProfitLossCycle
): Promise<{ syncedToFirebase: boolean; error?: string }> {
  const existing = getLocal<ProfitLossCycle[]>(STORAGE_KEYS.PROFIT_LOSS, []);
  const updated = sortProfitLossCycles([
    cycle,
    ...existing.filter(item => item.id !== cycle.id)
  ]);
  setLocal(STORAGE_KEYS.PROFIT_LOSS, updated);

  // Firebase rejects undefined values; sanitize optional fields
  const payload: Record<string, any> = {
    ...cycle,
    companyRate: cycle.companyRate !== undefined ? cycle.companyRate : null,
    heldPayoutTotal: cycle.heldPayoutTotal !== undefined ? cycle.heldPayoutTotal : 0,
    manualLossExtra: cycle.manualLossExtra !== undefined ? cycle.manualLossExtra : 0,
    employeeRows: cycle.employeeRows ? cycle.employeeRows.map(r => ({ ...r })) : null,
    notes: cycle.notes || null
  };

  try {
    await set(ref(db, `profitLossCycles/${cycle.id}`), payload);
    return { syncedToFirebase: true };
  } catch (e: any) {
    console.warn('Firebase saveProfitLossCycle error:', e);
    return {
      syncedToFirebase: false,
      error: e?.message || 'Saved locally only. Deploy database.rules.json to sync with Firebase.'
    };
  }
}

export async function deleteProfitLossCycle(
  cycleId: string
): Promise<{ syncedToFirebase: boolean; error?: string }> {
  const existing = getLocal<ProfitLossCycle[]>(STORAGE_KEYS.PROFIT_LOSS, []);
  setLocal(STORAGE_KEYS.PROFIT_LOSS, existing.filter(item => item.id !== cycleId));

  try {
    await remove(ref(db, `profitLossCycles/${cycleId}`));
    return { syncedToFirebase: true };
  } catch (e: any) {
    console.warn('Firebase deleteProfitLossCycle error:', e);
    return {
      syncedToFirebase: false,
      error: e?.message || 'Deleted locally only. Deploy database.rules.json to sync with Firebase.'
    };
  }
}

/* ========================================================================
   PROFIT & LOSS MASTER NAMES (/profitLossMasterNames)
   ======================================================================== */
function normalizeMasterNames(raw: unknown): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const pushName = (val: unknown) => {
    const candidate =
      typeof val === 'string'
        ? val
        : val && typeof val === 'object' && typeof (val as any).name === 'string'
        ? (val as any).name
        : '';
    const clean = candidate.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  };

  if (Array.isArray(raw)) {
    raw.forEach(pushName);
  } else if (raw && typeof raw === 'object') {
    Object.values(raw).forEach(pushName);
  }
  return result;
}

export async function getProfitLossMasterNamesWithStatus(): Promise<{
  names: string[];
  syncedFromFirebase: boolean;
  error?: string;
}> {
  try {
    const snapshot = await get(ref(db, 'profitLossMasterNames'));
    if (snapshot.exists()) {
      const list = normalizeMasterNames(snapshot.val());
      setLocal(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, list);
      return { names: list, syncedFromFirebase: true };
    }
    return {
      names: normalizeMasterNames(getLocal<string[]>(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, [])),
      syncedFromFirebase: true
    };
  } catch (e: any) {
    console.warn('Firebase getProfitLossMasterNames error:', e);
    return {
      names: normalizeMasterNames(getLocal<string[]>(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, [])),
      syncedFromFirebase: false,
      error: e?.message || 'Unable to read /profitLossMasterNames from Firebase.'
    };
  }
}

export async function getProfitLossMasterNames(): Promise<string[]> {
  const res = await getProfitLossMasterNamesWithStatus();
  return res.names;
}

export function subscribeToProfitLossMasterNames(
  callback: (names: string[]) => void,
  onError?: (errorMessage: string) => void
): () => void {
  try {
    const namesRef = ref(db, 'profitLossMasterNames');
    return onValue(
      namesRef,
      (snapshot: any) => {
        if (snapshot.exists()) {
          const list = normalizeMasterNames(snapshot.val());
          setLocal(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, list);
          callback(list);
        } else {
          callback(normalizeMasterNames(getLocal<string[]>(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, [])));
        }
      },
      (err: any) => {
        console.warn('Firebase subscribeToProfitLossMasterNames error:', err);
        if (onError) {
          onError(err?.message || 'Permission denied reading /profitLossMasterNames.');
        }
      }
    );
  } catch (e: any) {
    console.warn('Firebase subscribeToProfitLossMasterNames setup error:', e);
    if (onError) {
      onError(e?.message || 'Unable to subscribe to /profitLossMasterNames.');
    }
    return () => {};
  }
}

export async function saveProfitLossMasterNames(
  names: string[]
): Promise<{ syncedToFirebase: boolean; error?: string }> {
  const cleaned = normalizeMasterNames(names);
  setLocal(STORAGE_KEYS.PROFIT_LOSS_MASTER_NAMES, cleaned);

  try {
    await set(ref(db, 'profitLossMasterNames'), cleaned);
    return { syncedToFirebase: true };
  } catch (e: any) {
    console.warn('Firebase saveProfitLossMasterNames error:', e);
    return {
      syncedToFirebase: false,
      error: e?.message || 'Saved locally only. Deploy database.rules.json to sync master names with Firebase.'
    };
  }
}
