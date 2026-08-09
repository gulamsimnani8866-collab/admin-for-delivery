import { UserProfile, DailyReport, PaymentRecord, AuditLog, SystemSettings, AdminProfile } from '../types';
import { calculateEarnings, DEFAULT_SETTINGS, getPeriodKeyForDate, getPeriodDateRange } from './calculationService';

export const INITIAL_ADMIN: AdminProfile = {
  uid: 'admin_primary_001',
  email: 'admin@deliveryexpress.com',
  name: 'Chief Admin Ops',
  role: 'admin',
  accountStatus: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  lastLoginAt: new Date().toISOString()
};

export const INITIAL_USERS: UserProfile[] = [
  {
    uid: 'usr_rajesh_01',
    email: 'rajesh.kumar@delivery.com',
    name: 'Rajesh Kumar',
    mobile: '+919876543210',
    role: 'user',
    accountStatus: 'active',
    createdAt: '2026-01-15T09:30:00.000Z',
    lastLoginAt: '2026-08-08T08:15:00.000Z',
    totalReports: 24,
    verifiedReports: 22,
    pendingReports: 2,
    totalCompletedParcels: 1720,
    totalReturns: 95,
    totalEarnings: 28940,
    totalPaid: 21500
  },
  {
    uid: 'usr_priya_02',
    email: 'priya.sharma@delivery.com',
    name: 'Priya Sharma',
    mobile: '+919812345678',
    role: 'user',
    accountStatus: 'active',
    createdAt: '2026-02-01T10:00:00.000Z',
    lastLoginAt: '2026-08-07T18:45:00.000Z',
    totalReports: 30,
    verifiedReports: 28,
    pendingReports: 1,
    totalCompletedParcels: 2240,
    totalReturns: 110,
    totalEarnings: 38080,
    totalPaid: 32000
  },
  {
    uid: 'usr_vikram_03',
    email: 'vikram.singh@delivery.com',
    name: 'Vikram Singh',
    mobile: '+919765432109',
    role: 'user',
    accountStatus: 'disabled',
    createdAt: '2026-03-10T11:20:00.000Z',
    lastLoginAt: '2026-07-25T14:30:00.000Z',
    totalReports: 15,
    verifiedReports: 12,
    pendingReports: 0,
    totalCompletedParcels: 940,
    totalReturns: 60,
    totalEarnings: 15440,
    totalPaid: 15440
  },
  {
    uid: 'usr_amit_04',
    email: 'amit.patel@delivery.com',
    name: 'Amit Patel',
    mobile: '+919988776655',
    role: 'user',
    accountStatus: 'active',
    createdAt: '2026-05-01T08:00:00.000Z',
    lastLoginAt: '2026-08-08T07:10:00.000Z',
    totalReports: 18,
    verifiedReports: 16,
    pendingReports: 2,
    totalCompletedParcels: 1180,
    totalReturns: 72,
    totalEarnings: 19840,
    totalPaid: 14000
  }
];

export const INITIAL_REPORTS: DailyReport[] = [
  {
    id: 'rep_001',
    userId: 'usr_rajesh_01',
    userName: 'Rajesh Kumar',
    userEmail: 'rajesh.kumar@delivery.com',
    date: '2026-08-08',
    totalParcels: 85,
    completedParcels: 78,
    returnParcels: 7,
    appliedRate: 17,
    earnings: 1326,
    screenshotUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80',
    verificationStatus: 'pending',
    createdAt: '2026-08-08T10:00:00.000Z',
    updatedAt: '2026-08-08T10:00:00.000Z',
    periodKey: '2026-08-P1'
  },
  {
    id: 'rep_002',
    userId: 'usr_priya_02',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@delivery.com',
    date: '2026-08-08',
    totalParcels: 92,
    completedParcels: 88,
    returnParcels: 4,
    appliedRate: 17,
    earnings: 1496,
    screenshotUrl: 'https://images.unsplash.com/photo-1566576721346-d4a3b4eaeb55?auto=format&fit=crop&w=600&q=80',
    verificationStatus: 'verified',
    verifiedAt: '2026-08-08T10:30:00.000Z',
    verifiedBy: 'admin_primary_001',
    createdAt: '2026-08-08T09:15:00.000Z',
    updatedAt: '2026-08-08T10:30:00.000Z',
    periodKey: '2026-08-P1'
  },
  {
    id: 'rep_003',
    userId: 'usr_amit_04',
    userName: 'Amit Patel',
    userEmail: 'amit.patel@delivery.com',
    date: '2026-08-08',
    totalParcels: 65,
    completedParcels: 60,
    returnParcels: 5,
    appliedRate: 16,
    earnings: 960,
    screenshotUrl: 'https://images.unsplash.com/photo-1616401784845-180882ba9ba8?auto=format&fit=crop&w=600&q=80',
    verificationStatus: 'pending',
    createdAt: '2026-08-08T09:45:00.000Z',
    updatedAt: '2026-08-08T09:45:00.000Z',
    periodKey: '2026-08-P1'
  },
  {
    id: 'rep_004',
    userId: 'usr_rajesh_01',
    userName: 'Rajesh Kumar',
    userEmail: 'rajesh.kumar@delivery.com',
    date: '2026-08-07',
    totalParcels: 76,
    completedParcels: 72,
    returnParcels: 4,
    appliedRate: 17,
    earnings: 1224,
    screenshotUrl: 'https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=600&q=80',
    verificationStatus: 'verified',
    verifiedAt: '2026-08-07T18:00:00.000Z',
    verifiedBy: 'admin_primary_001',
    createdAt: '2026-08-07T17:00:00.000Z',
    updatedAt: '2026-08-07T18:00:00.000Z',
    periodKey: '2026-08-P1'
  },
  {
    id: 'rep_005',
    userId: 'usr_priya_02',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@delivery.com',
    date: '2026-08-07',
    totalParcels: 82,
    completedParcels: 79,
    returnParcels: 3,
    appliedRate: 17,
    earnings: 1343,
    screenshotUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80',
    verificationStatus: 'rejected',
    rejectionReason: 'Screenshot blurry and completed parcel count mismatch with log sheet.',
    createdAt: '2026-08-07T16:30:00.000Z',
    updatedAt: '2026-08-07T17:45:00.000Z',
    periodKey: '2026-08-P1'
  }
];

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'pay_2026_07_P2_01',
    userId: 'usr_rajesh_01',
    userName: 'Rajesh Kumar',
    userEmail: 'rajesh.kumar@delivery.com',
    periodKey: '2026-07-P2',
    periodName: 'Jul 16 - Jul 31, 2026',
    completedParcels: 1120,
    totalEarnings: 19040,
    status: 'paid',
    paymentDate: '2026-08-02T11:00:00.000Z',
    paymentReference: 'UPI/62198421098/PAYOUT',
    paymentMethod: 'Bank Transfer (UPI)',
    notes: 'Paid via Razorpay Payouts',
    updatedAt: '2026-08-02T11:00:00.000Z',
    updatedBy: 'admin_primary_001'
  },
  {
    id: 'pay_2026_07_P2_02',
    userId: 'usr_priya_02',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@delivery.com',
    periodKey: '2026-07-P2',
    periodName: 'Jul 16 - Jul 31, 2026',
    completedParcels: 1350,
    totalEarnings: 22950,
    status: 'paid',
    paymentDate: '2026-08-02T11:30:00.000Z',
    paymentReference: 'IMPS/9812401823/EXPRESS',
    paymentMethod: 'IMPS Direct',
    notes: 'Period 2 payout cleared',
    updatedAt: '2026-08-02T11:30:00.000Z',
    updatedBy: 'admin_primary_001'
  },
  {
    id: 'pay_2026_08_P1_01',
    userId: 'usr_rajesh_01',
    userName: 'Rajesh Kumar',
    userEmail: 'rajesh.kumar@delivery.com',
    periodKey: '2026-08-P1',
    periodName: 'Aug 1 - Aug 15, 2026',
    completedParcels: 580,
    totalEarnings: 9860,
    status: 'pending',
    updatedAt: '2026-08-08T00:00:00.000Z',
    updatedBy: 'system'
  },
  {
    id: 'pay_2026_08_P1_02',
    userId: 'usr_priya_02',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@delivery.com',
    periodKey: '2026-08-P1',
    periodName: 'Aug 1 - Aug 15, 2026',
    completedParcels: 640,
    totalEarnings: 10880,
    status: 'approved',
    updatedAt: '2026-08-08T08:00:00.000Z',
    updatedBy: 'admin_primary_001'
  }
];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log_001',
    adminUid: 'admin_primary_001',
    adminEmail: 'admin@deliveryexpress.com',
    action: 'ADMIN_LOGIN',
    timestamp: '2026-08-08T08:00:00.000Z',
    metadata: { ip: '127.0.0.1', device: 'Chrome / Windows' }
  },
  {
    id: 'log_002',
    adminUid: 'admin_primary_001',
    adminEmail: 'admin@deliveryexpress.com',
    action: 'REPORT_VERIFIED',
    targetId: 'rep_002',
    targetName: 'Priya Sharma (2026-08-08)',
    timestamp: '2026-08-08T10:30:00.000Z',
    metadata: { earnings: 1496, parcels: 88 }
  },
  {
    id: 'log_003',
    adminUid: 'admin_primary_001',
    adminEmail: 'admin@deliveryexpress.com',
    action: 'PAYMENT_STATUS_CHANGED',
    targetId: 'pay_2026_08_P1_02',
    targetName: 'Priya Sharma (Aug 1 - Aug 15)',
    timestamp: '2026-08-08T08:00:00.000Z',
    metadata: { oldStatus: 'pending', newStatus: 'approved' }
  }
];
