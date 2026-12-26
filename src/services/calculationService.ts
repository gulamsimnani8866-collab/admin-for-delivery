import { DailyReport, SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  tier1Rate: 16,
  tier2Rate: 17,
  tierThreshold: 70,
  period1StartDay: 1,
  period1EndDay: 15,
  companyName: 'Express Delivery Logistics',
  companyAddress: '100 Logistics Hub, Tech Park, City 560001',
  supportEmail: 'admin@deliveryexpress.com',
  updatedAt: new Date().toISOString(),
  updatedBy: 'system'
};

/**
 * Converts plain numeric/string User IDs (e.g. 100001389287) to Firebase Auth compatible email format
 */
export function formatLoginIdentityToEmail(identity: string): string {
  const clean = (identity || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) {
    return clean;
  }
  // Convert custom User ID (e.g. 100001389287) to Firebase Auth email format
  return `${clean.toLowerCase()}@delivery.com`;
}

/**
 * Safe Initials Extractor
 * Prevents TypeError: Cannot read properties of undefined (reading 'substring')
 */
export function getInitials(text?: string | null): string {
  if (!text || typeof text !== 'string') return 'AD';
  const clean = text.trim();
  if (clean.length === 0) return 'AD';
  return clean.substring(0, 2).toUpperCase();
}

/**
 * Calculates earnings based on completed parcels and active settings
 * Requirement 13:
 * < 70 completed parcels = ₹16 per parcel
 * >= 70 completed parcels = ₹17 per parcel
 */
export function calculateEarnings(
  completedParcels: number,
  settings: SystemSettings = DEFAULT_SETTINGS
): { rate: number; totalEarnings: number } {
  const count = Math.max(0, Number(completedParcels) || 0);
  const activeSettings = settings || DEFAULT_SETTINGS;
  const rate = count >= (activeSettings.tierThreshold || 70) 
    ? (activeSettings.tier2Rate || 17) 
    : (activeSettings.tier1Rate || 16);
  const totalEarnings = count * rate;
  return { rate, totalEarnings };
}

/**
 * Returns total days in a given month (handles leap years dynamically)
 * Requirement 14
 */
export function getDaysInMonth(year: number, monthZeroIndexed: number): number {
  return new Date(year, monthZeroIndexed + 1, 0).getDate();
}

/**
 * Gets Period Key format (e.g. 2026-08-P1 or 2026-08-P2)
 */
export function getPeriodKeyForDate(dateStr: string): string {
  if (!dateStr || typeof dateStr !== 'string') return 'UNKNOWN';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'UNKNOWN';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = d.getDate();
  const period = day <= 15 ? 'P1' : 'P2';
  return `${year}-${month}-${period}`;
}

/**
 * Calculates start date, end date, and total days for a period key
 */
export function getPeriodDateRange(periodKey: string): {
  startDate: string;
  endDate: string;
  totalDays: number;
  year: number;
  month: number;
  periodNum: 1 | 2;
  label: string;
} {
  const parts = (periodKey || '').split('-');
  const year = parseInt(parts[0], 10) || new Date().getFullYear();
  const month = parseInt(parts[1], 10) || (new Date().getMonth() + 1);
  const periodNum: 1 | 2 = parts[2] === 'P2' ? 2 : 1;

  const monthZeroIdx = month - 1;
  const monthName = new Date(year, monthZeroIdx, 1).toLocaleString('default', { month: 'short' });

  if (periodNum === 1) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-15`;
    return {
      startDate,
      endDate,
      totalDays: 15,
      year,
      month,
      periodNum: 1,
      label: `Period 1 (${monthName} 1 - ${monthName} 15, ${year})`
    };
  } else {
    const lastDay = getDaysInMonth(year, monthZeroIdx);
    const startDate = `${year}-${String(month).padStart(2, '0')}-16`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const totalDays = lastDay - 16 + 1;
    return {
      startDate,
      endDate,
      totalDays,
      year,
      month,
      periodNum: 2,
      label: `Period 2 (${monthName} 16 - ${monthName} ${lastDay}, ${year})`
    };
  }
}

/**
 * Identifies an absent day report (0 total, 0 completed, and 0 return parcels)
 */
export function isAbsentReport(
  report: Pick<DailyReport, 'totalParcels' | 'completedParcels' | 'returnParcels'>
): boolean {
  const total = Number(report.totalParcels) || 0;
  const completed = Number(report.completedParcels) || 0;
  const returns = Number(report.returnParcels) || 0;
  return total === 0 && completed === 0 && returns === 0;
}

/**
 * Computes compact billing period label (e.g. "01 to 15 Dec 2026") for a periodKey
 */
export function getCompactPeriodLabel(periodKey: string): string {
  const { year, month, periodNum } = getPeriodDateRange(periodKey);
  const shortMonth = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'short' });
  const startDay = String(periodNum === 1 ? 1 : 16).padStart(2, '0');
  const endDay = String(periodNum === 1 ? 15 : getDaysInMonth(year, month - 1)).padStart(2, '0');
  return `${startDay} to ${endDay} ${shortMonth} ${year}`;
}

export function round2(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Computes derived Profit & Loss billing cycle metrics consistently:
 *   1. If missingParcels === 0 (and no held/manual adjustments):
 *        lossExtra = 0, netProfit = netPayment - dbPaidTotal
 *   2. If missingParcels !== 0 (e.g. -6):
 *        missingParcelAmount = round2(missingParcels * effectiveCompanyRate)
 *        (uses companyRate if provided, else grossWithTds / companyParcels)
 *   3. If delivery boy rows are marked "Don't Pay" (heldPayoutTotal > 0):
 *        adds heldPayoutTotal to lossExtra as Extra (+)
 *   Final:
 *        lossExtra = round2(missingParcelAmount + heldPayoutTotal + manualLossExtra)
 *        netProfit = round2(netPayment - dbPaidTotal + lossExtra)
 */
export function calculateProfitLossMetrics(input: {
  companyParcels: number;
  dbParcels: number;
  companyRate?: number;
  grossWithTds: number;
  dbPaidTotal: number;
  heldPayoutTotal?: number;
  lossExtra: number;
}): {
  missingParcels: number;
  effectiveCompanyRate: number;
  missingParcelAmount: number;
  tdsAmount: number;
  netPayment: number;
  lossExtra: number;
  netProfit: number;
} {
  const companyParcels = Number(input.companyParcels) || 0;
  const dbParcels = Number(input.dbParcels) || 0;
  const explicitRate = Number(input.companyRate) || 0;
  const grossWithTds = round2(input.grossWithTds);
  const dbPaidTotal = round2(input.dbPaidTotal);
  const heldPayoutTotal = round2(input.heldPayoutTotal || 0);
  const manualLossExtra = round2(input.lossExtra);

  const missingParcels = companyParcels - dbParcels;
  const effectiveCompanyRate =
    explicitRate > 0
      ? explicitRate
      : companyParcels > 0 && grossWithTds > 0
      ? round2(grossWithTds / companyParcels)
      : 0;
  const missingParcelAmount =
    missingParcels !== 0 && effectiveCompanyRate > 0
      ? round2(missingParcels * effectiveCompanyRate)
      : 0;
  const tdsAmount = round2(grossWithTds * 0.02);
  const netPayment = round2(grossWithTds - tdsAmount);
  const lossExtra = round2(missingParcelAmount + heldPayoutTotal + manualLossExtra);
  const netProfit = round2(netPayment - dbPaidTotal + lossExtra);

  return {
    missingParcels,
    effectiveCompanyRate,
    missingParcelAmount,
    tdsAmount,
    netPayment,
    lossExtra,
    netProfit
  };
}

/**
 * Format currency in INR with 2 decimal places (used in P&L calculator)
 */
export function formatINRWithDecimals(amount: number): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

/**
 * Format currency in INR
 */
export function formatINR(amount: number): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}
