export type UserRole = 'admin' | 'user';
export type AccountStatus = 'active' | 'disabled';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type PaymentStatus = 'pending' | 'approved' | 'paid' | 'completed' | 'processing';

export interface AdminProfile {
  uid: string;
  email: string;
  role: 'admin';
  accountStatus: AccountStatus;
  createdAt: string;
  lastLoginAt: string;
  name?: string;
  userId?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  password?: string; // Stored for simple direct Realtime DB lookup authentication in user panel
  userId?: string; // Custom numeric or alphanumeric User ID (e.g. 100001389287)
  employeeId?: string; // Employee ID
  displayIdentity?: string;
  name: string;
  mobile: string;
  hubName?: string; // Hub Name
  deliveryPartner?: 'Flipkart' | 'Shadowfax' | 'Delhivery' | string; // Delivery Partner name
  role: 'user';
  accountStatus: AccountStatus;
  createdAt: string;
  lastLoginAt?: string | null;
  totalReports?: number;
  verifiedReports?: number;
  pendingReports?: number;
  totalCompletedParcels?: number;
  totalReturns?: number;
  totalEarnings?: number;
  totalPaid?: number;
}

export interface DailyReport {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  date: string; // YYYY-MM-DD
  totalParcels: number;
  completedParcels: number;
  returnParcels: number;
  appliedRate: number; // ₹16 or ₹17
  earnings: number;
  screenshotUrl?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  periodKey: string; // e.g. 2026-08-P1 or 2026-08-P2
}

export interface PeriodSummary {
  periodKey: string; // 2026-08-P1
  userId: string;
  userName: string;
  year: number;
  month: number;
  periodNumber: 1 | 2; // 1 = 1-15, 2 = 16-End
  startDate: string;
  endDate: string;
  totalReportingDays: number;
  reportsSubmitted: number;
  reportsMissing: number;
  totalParcels: number;
  completedParcels: number;
  returnParcels: number;
  totalEarnings: number;
  verifiedEarnings: number;
  pendingEarnings: number;
  paymentStatus: PaymentStatus;
  paymentDate?: string | null;
  paymentReference?: string | null;
}

export interface PaymentInfo {
  cycleId: string;           // e.g. "cycle_2026_08_A" or "2026-08-P1"
  uid: string;               // Delivery Boy User ID
  paidAmount: number;        // e.g. 19276
  paymentDate: string;       // Formatted DD-MM-YYYY, e.g. "15-08-2026"
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash' | string;
  transactionId: string;     // UTR / Transaction Ref ID, e.g. "123456789012"
  paymentProofUrl?: string;  // Cloudinary secure URL or Storage URL for uploaded screenshot
  paymentStatus: 'completed' | 'pending' | 'processing';
  updatedAt: string;         // ISO String timestamp
  updatedBy: string;         // Admin User ID / Email
}

export interface AdminPaymentInput {
  uid: string;
  cycleId: string;
  paidAmount: number;
  paymentDate: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash' | string;
  transactionId: string;
  proofFile?: File;
  adminId: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  periodKey: string;
  periodName: string; // e.g. "Aug 1 - Aug 15, 2026"
  completedParcels: number;
  totalEarnings: number;
  paidAmount?: number;
  status: PaymentStatus | 'completed' | 'processing';
  paymentStatus?: 'completed' | 'pending' | 'processing';
  paymentDate?: string | null;
  paymentReference?: string | null;
  transactionId?: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  notes?: string;
  updatedAt: string;
  updatedBy: string;
}


export interface BillingCycleEmployeeRow {
  id: string;
  name: string;
  parcelsDelivered: number;
  rate: string;              // e.g. "16" (auto-calc) or "16,17" (manual paid amount)
  paidAmount: number;
  dontPay: boolean;          // true = payout issue / held back from DB Paid Total
}

export interface ProfitLossCycle {
  id: string;
  periodKey: string;         // e.g. "2026-12-P1"
  billingPeriod: string;     // e.g. "01 to 15 Dec 2026"
  paymentDate: string;       // YYYY-MM-DD
  employees: number;
  companyParcels: number;
  dbParcels: number;
  missingParcels: number;    // companyParcels - dbParcels
  companyRate?: number;      // optional per-parcel rate helper
  grossWithTds: number;
  tdsAmount: number;         // round2(grossWithTds * 0.02)
  netPayment: number;        // round2(grossWithTds - tdsAmount)
  dbPaidTotal: number;
  heldPayoutTotal?: number;  // sum of "Don't Pay" employee rows (unpaid / kept as extra)
  manualLossExtra?: number;  // optional manual adjustment (negative = loss, positive = extra)
  lossExtra: number;         // (missingParcels * companyRate) + heldPayoutTotal + manualLossExtra
  netProfit: number;         // round2(netPayment - dbPaidTotal + lossExtra)
  employeeRows?: BillingCycleEmployeeRow[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AuditLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: 
    | 'ADMIN_LOGIN'
    | 'USER_CREATED'
    | 'USER_DISABLED'
    | 'USER_ENABLED'
    | 'USER_EDITED'
    | 'USER_PASSWORD_RESET_SENT'
    | 'REPORT_VERIFIED'
    | 'REPORT_REJECTED'
    | 'REPORT_EDITED'
    | 'REPORT_DELETED'
    | 'PAYMENT_STATUS_CHANGED'
    | 'SETTINGS_UPDATED'
    | 'PROFIT_LOSS_CYCLE_CREATED'
    | 'PROFIT_LOSS_CYCLE_UPDATED'
    | 'PROFIT_LOSS_CYCLE_DELETED';
  targetId?: string;
  targetName?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface SystemSettings {
  tier1Rate: number; // Rate for < threshold (default 16)
  tier2Rate: number; // Rate for >= threshold (default 17)
  tierThreshold: number; // Parcels threshold (default 70)
  period1StartDay: number; // 1
  period1EndDay: number; // 15
  companyName: string;
  companyAddress: string;
  supportEmail: string;
  updatedAt: string;
  updatedBy: string;
}
