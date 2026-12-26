import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../common/Modal';
import { BillingCycleEmployeeRow, DailyReport, ProfitLossCycle, UserProfile } from '../../types';
import {
  calculateProfitLossMetrics,
  formatINRWithDecimals,
  getCompactPeriodLabel,
  getDaysInMonth,
  getPeriodDateRange,
  round2
} from '../../services/calculationService';
import {
  getProfitLossMasterNamesWithStatus,
  saveProfitLossMasterNames,
  subscribeToProfitLossMasterNames
} from '../../services/firebaseService';
import {
  Calendar,
  Package,
  Users,
  Plus,
  Trash2,
  ShieldAlert,
  Sparkles,
  X,
  UserPlus,
  CheckCircle2
} from 'lucide-react';

interface BillingCycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCycle: ProfitLossCycle | null;
  reports: DailyReport[];
  users?: UserProfile[];
  adminUid: string;
  onSave: (cycle: ProfitLossCycle, isEdit: boolean) => Promise<void>;
}

interface EmployeeFormRow {
  id: string;
  name: string;
  parcelsDelivered: string;
  rate: string;
  manualPaidAmount: string;
  dontPay: boolean;
}

const MASTER_NAMES_STORAGE_KEY = 'dprs_admin_pl_master_names';

const MONTHS = [
  { m: 1, name: 'January' },
  { m: 2, name: 'February' },
  { m: 3, name: 'March' },
  { m: 4, name: 'April' },
  { m: 5, name: 'May' },
  { m: 6, name: 'June' },
  { m: 7, name: 'July' },
  { m: 8, name: 'August' },
  { m: 9, name: 'September' },
  { m: 10, name: 'October' },
  { m: 11, name: 'November' },
  { m: 12, name: 'December' }
];

const isSingleNumericRate = (rateStr: string): boolean => {
  const trimmed = rateStr.trim();
  if (!trimmed) return false;
  return /^\d+(\.\d+)?$/.test(trimmed);
};

const getAutoPaymentDate = (year: number, month: number, periodNum: 1 | 2): string => {
  const mm = String(month).padStart(2, '0');
  const day = periodNum === 1 ? 15 : getDaysInMonth(year, month - 1);
  return `${year}-${mm}-${String(day).padStart(2, '0')}`;
};

const parsePeriodKey = (periodKey: string): { year: number; month: number; periodNum: 1 | 2 } => {
  const parts = (periodKey || '').split('-');
  const now = new Date();
  return {
    year: parseInt(parts[0], 10) || now.getFullYear(),
    month: parseInt(parts[1], 10) || now.getMonth() + 1,
    periodNum: parts[2] === 'P2' ? 2 : 1
  };
};

const makeRowId = (): string =>
  `emp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

const createEmptyRow = (defaultName = ''): EmployeeFormRow => ({
  id: makeRowId(),
  name: defaultName,
  parcelsDelivered: '',
  rate: '',
  manualPaidAmount: '',
  dontPay: false
});

const loadMasterNames = (): string[] => {
  try {
    const raw = localStorage.getItem(MASTER_NAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string' && n.trim().length > 0) : [];
  } catch {
    return [];
  }
};

const persistMasterNames = (names: string[]): void => {
  try {
    localStorage.setItem(MASTER_NAMES_STORAGE_KEY, JSON.stringify(names));
  } catch {
    // Ignore storage quota errors
  }
};

const parseSignedAmount = (raw: string): number => {
  const normalized = (raw || '')
    .replace(/[−–—]/g, '-')
    .replace(/[₹,\s]/g, '');
  if (!normalized || normalized === '-' || normalized === '+' || normalized === '.' || normalized === '-.' || normalized === '+.') {
    return 0;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? round2(parsed) : 0;
};

const sanitizeSignedInput = (raw: string): string => {
  const cleaned = raw
    .replace(/[−–—]/g, '-')
    .replace(/[₹,\s]/g, '');
  // Allow optional single leading sign, digits, and single decimal point while typing
  const match = cleaned.match(/^[-+]?\d*\.?\d{0,2}/);
  return match ? match[0] : '';
};

const getRowPaidAmount = (row: EmployeeFormRow): number => {
  const parcels = Number(row.parcelsDelivered) || 0;
  if (isSingleNumericRate(row.rate)) {
    return round2(parcels * Number(row.rate));
  }
  return round2(Number(row.manualPaidAmount) || 0);
};

/**
 * Groups 15-day daily reports for a given periodKey into Section B employee rows,
 * using the same date window (1st-15th / 16th-Month End) as the 15-Day Reporting section.
 */
const buildEmployeeRowsFromPeriodReports = (
  periodKey: string,
  reportsList: DailyReport[],
  usersList: UserProfile[]
): { rows: EmployeeFormRow[]; logCount: number; periodLabel: string } => {
  const range = getPeriodDateRange(periodKey);
  const periodLabel = getCompactPeriodLabel(periodKey);
  const matching = reportsList.filter(
    r => r.date && r.date >= range.startDate && r.date <= range.endDate
  );

  if (matching.length === 0) {
    return { rows: [], logCount: 0, periodLabel };
  }

  const userMap = new Map<string, UserProfile>();
  usersList.forEach(u => {
    if (u.uid) userMap.set(u.uid, u);
    if (u.userId) userMap.set(u.userId, u);
  });

  const grouped = new Map<string, DailyReport[]>();
  matching.forEach(r => {
    const key = r.userId || r.userEmail || r.userName || 'unknown';
    const list = grouped.get(key);
    if (list) list.push(r);
    else grouped.set(key, [r]);
  });

  const rows: EmployeeFormRow[] = Array.from(grouped.entries())
    .map(([partnerId, logs]) => {
      const profile = userMap.get(partnerId);
      const name = profile?.name || logs[0]?.userName || 'Delivery Boy';
      const parcels = logs.reduce((s, r) => s + (Number(r.completedParcels) || 0), 0);
      const earnings = round2(logs.reduce((s, r) => s + (Number(r.earnings) || 0), 0));
      const uniqueRates = Array.from(
        new Set(
          logs
            .map(r => Number(r.appliedRate) || 0)
            .filter(rate => rate > 0)
        )
      ).sort((a, b) => a - b);

      const rateStr = uniqueRates.join(',');
      const singleMatchesEarnings =
        isSingleNumericRate(rateStr) &&
        Math.abs(round2(parcels * Number(rateStr)) - earnings) <= 0.01;

      return {
        id: makeRowId(),
        name,
        parcelsDelivered: String(parcels),
        rate: singleMatchesEarnings || !isSingleNumericRate(rateStr) ? rateStr : `${rateStr} (mixed)`,
        manualPaidAmount: singleMatchesEarnings ? '' : String(earnings),
        dontPay: false
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return { rows, logCount: matching.length, periodLabel };
};

export const BillingCycleModal: React.FC<BillingCycleModalProps> = ({
  isOpen,
  onClose,
  editingCycle,
  reports,
  users = [],
  adminUid,
  onSave
}) => {
  // Section A: Billing & Company Payout Details
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedPeriodNum, setSelectedPeriodNum] = useState<1 | 2>(() =>
    new Date().getDate() <= 15 ? 1 : 2
  );
  const [paymentDate, setPaymentDate] = useState<string>(() => {
    const now = new Date();
    return getAutoPaymentDate(now.getFullYear(), now.getMonth() + 1, now.getDate() <= 15 ? 1 : 2);
  });
  const [periodRangeText, setPeriodRangeText] = useState<string>('');
  const [companyRate, setCompanyRate] = useState<string>('');
  const [companyParcels, setCompanyParcels] = useState<string>('');
  const [grossAmount, setGrossAmount] = useState<string>('');
  const [grossManuallyEdited, setGrossManuallyEdited] = useState<boolean>(false);

  // Section B: Employee (Delivery Boy) Payouts & Parcels
  const [customMasterNames, setCustomMasterNames] = useState<string[]>(loadMasterNames);
  const [masterNamesNotice, setMasterNamesNotice] = useState<string>('');
  const [masterNamesLoading, setMasterNamesLoading] = useState<boolean>(false);
  const [isManageNamesOpen, setIsManageNamesOpen] = useState<boolean>(false);
  const [newMasterName, setNewMasterName] = useState<string>('');
  const [employeeRows, setEmployeeRows] = useState<EmployeeFormRow[]>([createEmptyRow()]);
  const [autoFillHint, setAutoFillHint] = useState<string>('');

  // Section C: Reconciliation, Loss / Extra & Notes
  const [lossExtra, setLossExtra] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const usersRef = useRef<UserProfile[]>(users);
  usersRef.current = users;
  const reportsRef = useRef<DailyReport[]>(reports);
  reportsRef.current = reports;

  const loadRemoteMasterNames = () => {
    setMasterNamesLoading(true);
    getProfitLossMasterNamesWithStatus()
      .then(res => {
        setCustomMasterNames(res.names);
        setMasterNamesNotice(
          res.syncedFromFirebase
            ? ''
            : `Could not read /profitLossMasterNames from Firebase: ${res.error || 'Permission denied'}`
        );
      })
      .finally(() => {
        setMasterNamesLoading(false);
      });
  };

  // Fetch and realtime-sync /profitLossMasterNames whenever the modal is open
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setMasterNamesLoading(true);
    getProfitLossMasterNamesWithStatus()
      .then(res => {
        if (!active) return;
        setCustomMasterNames(res.names);
        setMasterNamesNotice(
          res.syncedFromFirebase
            ? ''
            : `Could not read /profitLossMasterNames from Firebase: ${res.error || 'Permission denied'}`
        );
      })
      .finally(() => {
        if (active) setMasterNamesLoading(false);
      });

    const unsub = subscribeToProfitLossMasterNames(
      names => {
        if (!active) return;
        setCustomMasterNames(names);
        setMasterNamesNotice('');
      },
      errMsg => {
        if (!active) return;
        setMasterNamesNotice(`Could not read /profitLossMasterNames from Firebase: ${errMsg}`);
      }
    );
    return () => {
      active = false;
      unsub();
    };
  }, [isOpen]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([2025, 2026, new Date().getFullYear(), selectedYear]);
    reports.forEach(r => {
      const y = Number(r.date?.slice(0, 4));
      if (Number.isInteger(y) && y >= 2020 && y <= 2100) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [reports, selectedYear]);

  const masterNameOptions = useMemo(() => {
    const seen = new Set<string>();
    const combined: string[] = [];
    const add = (name?: string) => {
      const clean = (name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(clean);
      }
    };
    users.forEach(u => add(u.name));
    customMasterNames.forEach(add);
    employeeRows.forEach(r => add(r.name));
    return combined;
  }, [users, customMasterNames, employeeRows]);

  const periodKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-P${selectedPeriodNum}`;
  const autoPeriodRange = getCompactPeriodLabel(periodKey);
  const endDay = getDaysInMonth(selectedYear, selectedMonth - 1);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setAutoFillHint('');
    setIsManageNamesOpen(false);
    setNewMasterName('');

    const defaultNames = Array.from(
      new Set([
        ...usersRef.current.map(u => (u.name || '').trim()).filter(Boolean),
        ...loadMasterNames()
      ])
    );

    if (editingCycle) {
      const parsed = parsePeriodKey(editingCycle.periodKey);
      setSelectedYear(parsed.year);
      setSelectedMonth(parsed.month);
      setSelectedPeriodNum(parsed.periodNum);
      setPaymentDate(editingCycle.paymentDate || getAutoPaymentDate(parsed.year, parsed.month, parsed.periodNum));
      setPeriodRangeText(editingCycle.billingPeriod || getCompactPeriodLabel(editingCycle.periodKey));
      setCompanyRate(
        editingCycle.companyRate !== undefined && editingCycle.companyRate !== null
          ? String(editingCycle.companyRate)
          : ''
      );
      setCompanyParcels(editingCycle.companyParcels ? String(editingCycle.companyParcels) : '');
      setGrossAmount(editingCycle.grossWithTds ? String(editingCycle.grossWithTds) : '');
      const expectedAuto =
        editingCycle.companyRate && editingCycle.companyParcels
          ? round2(editingCycle.companyRate * editingCycle.companyParcels)
          : null;
      setGrossManuallyEdited(
        expectedAuto !== null ? Math.abs(expectedAuto - editingCycle.grossWithTds) > 0.01 : true
      );

      if (editingCycle.employeeRows && editingCycle.employeeRows.length > 0) {
        setEmployeeRows(
          editingCycle.employeeRows.map(row => ({
            id: row.id || makeRowId(),
            name: row.name || '',
            parcelsDelivered: String(row.parcelsDelivered ?? ''),
            rate: row.rate || '',
            manualPaidAmount: isSingleNumericRate(row.rate || '') ? '' : String(row.paidAmount ?? ''),
            dontPay: Boolean(row.dontPay)
          }))
        );
      } else if (editingCycle.dbParcels > 0 || editingCycle.dbPaidTotal > 0) {
        setEmployeeRows([
          {
            id: makeRowId(),
            name: defaultNames[0] || '',
            parcelsDelivered: String(editingCycle.dbParcels || ''),
            rate: 'custom',
            manualPaidAmount: String(editingCycle.dbPaidTotal || ''),
            dontPay: false
          }
        ]);
      } else {
        setEmployeeRows([createEmptyRow(defaultNames[0] || '')]);
      }

      const restoredHeldTotal = editingCycle.employeeRows
        ? round2(
            editingCycle.employeeRows.reduce(
              (sum, row) => sum + (row.dontPay ? Number(row.paidAmount) || 0 : 0),
              0
            )
          )
        : Number(editingCycle.heldPayoutTotal) || 0;
      const restoredEffectiveRate =
        editingCycle.companyRate && editingCycle.companyRate > 0
          ? editingCycle.companyRate
          : editingCycle.companyParcels > 0 && editingCycle.grossWithTds > 0
          ? round2(editingCycle.grossWithTds / editingCycle.companyParcels)
          : 0;
      const restoredMissingAmount =
        restoredEffectiveRate > 0 && (Number(editingCycle.missingParcels) || 0) !== 0
          ? round2((Number(editingCycle.missingParcels) || 0) * restoredEffectiveRate)
          : 0;
      const restoredManualLossExtra =
        editingCycle.manualLossExtra !== undefined && editingCycle.manualLossExtra !== null
          ? editingCycle.manualLossExtra
          : round2((Number(editingCycle.lossExtra) || 0) - restoredHeldTotal - restoredMissingAmount);

      setLossExtra(restoredManualLossExtra === 0 ? '' : String(restoredManualLossExtra));
      setNotes(editingCycle.notes || '');
    } else {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      const p: 1 | 2 = now.getDate() <= 15 ? 1 : 2;
      const key = `${y}-${String(m).padStart(2, '0')}-P${p}`;
      setSelectedYear(y);
      setSelectedMonth(m);
      setSelectedPeriodNum(p);
      setPaymentDate(getAutoPaymentDate(y, m, p));
      setPeriodRangeText(getCompactPeriodLabel(key));
      setCompanyRate('');
      setCompanyParcels('');
      setGrossAmount('');
      setGrossManuallyEdited(false);
      setLossExtra('');
      setNotes('');

      const autoFetched = buildEmployeeRowsFromPeriodReports(key, reportsRef.current, usersRef.current);
      if (autoFetched.rows.length > 0) {
        setEmployeeRows(autoFetched.rows);
        setAutoFillHint(
          `Auto-loaded ${autoFetched.rows.length} delivery boys from ${autoFetched.logCount} 15-Day Report logs (${autoFetched.periodLabel}).`
        );
      } else {
        setEmployeeRows([createEmptyRow(defaultNames[0] || '')]);
        setAutoFillHint(
          `No 15-Day Report logs found for ${autoFetched.periodLabel} — change Month/Period or enter manually.`
        );
      }
    }
  }, [isOpen, editingCycle]);

  const handleCycleChange = (year: number, month: number, periodNum: 1 | 2) => {
    const key = `${year}-${String(month).padStart(2, '0')}-P${periodNum}`;
    const label = getCompactPeriodLabel(key);
    setSelectedYear(year);
    setSelectedMonth(month);
    setSelectedPeriodNum(periodNum);
    setPaymentDate(getAutoPaymentDate(year, month, periodNum));
    setPeriodRangeText(label);

    if (!editingCycle) {
      const autoFetched = buildEmployeeRowsFromPeriodReports(key, reports, users);
      if (autoFetched.rows.length > 0) {
        setEmployeeRows(autoFetched.rows);
        setAutoFillHint(
          `Auto-loaded ${autoFetched.rows.length} delivery boys from ${autoFetched.logCount} 15-Day Report logs (${autoFetched.periodLabel}).`
        );
      } else {
        setEmployeeRows([createEmptyRow('')]);
        setAutoFillHint(
          `No 15-Day Report logs found for ${autoFetched.periodLabel} — enter delivery boys manually.`
        );
      }
    } else {
      setAutoFillHint('');
    }
  };

  // Section A calculations
  const numericCompanyRate = Number(companyRate) || 0;
  const numericCompanyParcels = Number(companyParcels) || 0;
  const autoGross = round2(numericCompanyRate * numericCompanyParcels);
  const effectiveGross = grossManuallyEdited
    ? round2(Number(grossAmount) || 0)
    : autoGross;
  const tdsAmount = round2(effectiveGross * 0.02);
  const paymentAmount = round2(effectiveGross - tdsAmount);

  // Section B aggregations
  const allEmployeesParcels = employeeRows.reduce(
    (sum, row) => sum + (Number(row.parcelsDelivered) || 0),
    0
  );
  const totalPaidToDeliveryBoys = round2(
    employeeRows.reduce((sum, row) => sum + (row.dontPay ? 0 : getRowPaidAmount(row)), 0)
  );
  const heldPayoutTotal = round2(
    employeeRows.reduce((sum, row) => sum + (row.dontPay ? getRowPaidAmount(row) : 0), 0)
  );
  const activeEmployeeCount = employeeRows.filter(
    row => row.name.trim() || (Number(row.parcelsDelivered) || 0) > 0 || getRowPaidAmount(row) > 0
  ).length || employeeRows.length;

  // Section C calculations (missingParcels * companyRate + held "Don't Pay" payouts auto-feed Loss / Extra)
  const numericManualLossExtra = parseSignedAmount(lossExtra);
  const isManualLossMode = lossExtra.trimStart().startsWith('-');
  const setAdjustmentMode = (mode: 'extra' | 'loss') => {
    const unsigned = lossExtra.replace(/^[-+]/, '');
    if (mode === 'loss') {
      setLossExtra(unsigned ? `-${unsigned}` : '-');
    } else {
      setLossExtra(unsigned);
    }
  };
  const derived = calculateProfitLossMetrics({
    companyParcels: numericCompanyParcels,
    dbParcels: allEmployeesParcels,
    companyRate: numericCompanyRate,
    grossWithTds: effectiveGross,
    dbPaidTotal: totalPaidToDeliveryBoys,
    heldPayoutTotal,
    lossExtra: numericManualLossExtra
  });
  const autoLossExtra = round2(derived.missingParcelAmount + heldPayoutTotal);

  const handleAddEmployeeRow = () => {
    setEmployeeRows(prev => [...prev, createEmptyRow('')]);
  };

  const handleRemoveEmployeeRow = (id: string) => {
    setEmployeeRows(prev => {
      if (prev.length <= 1) return [createEmptyRow('')];
      return prev.filter(row => row.id !== id);
    });
  };

  const handleSelectEmployeeName = (rowId: string, selectedName: string) => {
    const clean = selectedName.trim();
    if (!clean) {
      updateEmployeeRow(rowId, {
        name: '',
        parcelsDelivered: '',
        rate: '',
        manualPaidAmount: ''
      });
      return;
    }

    const { rows, periodLabel } = buildEmployeeRowsFromPeriodReports(periodKey, reports, users);
    const matched = rows.find(r => r.name.trim().toLowerCase() === clean.toLowerCase());

    if (matched) {
      updateEmployeeRow(rowId, {
        name: selectedName,
        parcelsDelivered: matched.parcelsDelivered,
        rate: matched.rate,
        manualPaidAmount: matched.manualPaidAmount
      });
      setAutoFillHint(
        `Auto-filled ${selectedName}: ${matched.parcelsDelivered} parcels, rate ${matched.rate || 'custom'} (${periodLabel}).`
      );
    } else {
      updateEmployeeRow(rowId, {
        name: selectedName,
        parcelsDelivered: '',
        rate: '',
        manualPaidAmount: ''
      });
      setAutoFillHint(
        `No 15-Day Report logs found for ${selectedName} in ${periodLabel} — enter manually.`
      );
    }
  };

  const updateEmployeeRow = (id: string, patch: Partial<EmployeeFormRow>) => {
    setEmployeeRows(prev =>
      prev.map(row => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleAddMasterName = async () => {
    const clean = newMasterName.trim();
    if (!clean) return;
    if (customMasterNames.some(n => n.toLowerCase() === clean.toLowerCase())) {
      setNewMasterName('');
      return;
    }
    const updated = [...customMasterNames, clean];
    setCustomMasterNames(updated);
    persistMasterNames(updated);
    setNewMasterName('');
    const res = await saveProfitLossMasterNames(updated);
    setMasterNamesNotice(res.syncedToFirebase ? '' : res.error || 'Saved locally only.');
  };

  const handleDeleteMasterName = async (nameToDelete: string) => {
    const updated = customMasterNames.filter(n => n !== nameToDelete);
    setCustomMasterNames(updated);
    persistMasterNames(updated);
    const res = await saveProfitLossMasterNames(updated);
    setMasterNamesNotice(res.syncedToFirebase ? '' : res.error || 'Saved locally only.');
  };

  const handleAutoFillFromReports = () => {
    const { rows, logCount, periodLabel } = buildEmployeeRowsFromPeriodReports(periodKey, reports, users);

    if (rows.length === 0) {
      setAutoFillHint(`No 15-Day Report logs found for ${periodLabel}.`);
      return;
    }

    setEmployeeRows(rows);
    setAutoFillHint(
      `Loaded ${rows.length} delivery boys from ${logCount} 15-Day Report logs (${periodLabel}).`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!paymentDate) {
      setError('Please select a payment date.');
      return;
    }

    const sanitizedRows: BillingCycleEmployeeRow[] = employeeRows
      .filter(row => row.name.trim() || (Number(row.parcelsDelivered) || 0) > 0 || getRowPaidAmount(row) > 0)
      .map(row => ({
        id: row.id,
        name: row.name.trim() || 'Delivery Boy',
        parcelsDelivered: Math.max(0, Math.round(Number(row.parcelsDelivered) || 0)),
        rate: row.rate.trim(),
        paidAmount: getRowPaidAmount(row),
        dontPay: row.dontPay
      }));

    const finalDbParcels = sanitizedRows.reduce((s, r) => s + r.parcelsDelivered, 0);
    const finalDbPaidTotal = round2(
      sanitizedRows.reduce((s, r) => s + (r.dontPay ? 0 : r.paidAmount), 0)
    );
    const finalHeldPayoutTotal = round2(
      sanitizedRows.reduce((s, r) => s + (r.dontPay ? r.paidAmount : 0), 0)
    );
    const finalMetrics = calculateProfitLossMetrics({
      companyParcels: Math.max(0, Math.round(numericCompanyParcels)),
      dbParcels: finalDbParcels,
      companyRate: numericCompanyRate,
      grossWithTds: effectiveGross,
      dbPaidTotal: finalDbPaidTotal,
      heldPayoutTotal: finalHeldPayoutTotal,
      lossExtra: numericManualLossExtra
    });

    const nowISO = new Date().toISOString();
    const cycle: ProfitLossCycle = {
      id: editingCycle?.id || `pl_${periodKey}_${Date.now()}`,
      periodKey,
      billingPeriod: periodRangeText.trim() || autoPeriodRange,
      paymentDate,
      employees: sanitizedRows.length,
      companyParcels: Math.max(0, Math.round(numericCompanyParcels)),
      dbParcels: finalDbParcels,
      missingParcels: finalMetrics.missingParcels,
      companyRate: numericCompanyRate > 0 ? numericCompanyRate : undefined,
      grossWithTds: effectiveGross,
      tdsAmount: finalMetrics.tdsAmount,
      netPayment: finalMetrics.netPayment,
      dbPaidTotal: finalDbPaidTotal,
      heldPayoutTotal: finalHeldPayoutTotal,
      manualLossExtra: numericManualLossExtra,
      lossExtra: finalMetrics.lossExtra,
      netProfit: finalMetrics.netProfit,
      employeeRows: sanitizedRows,
      notes: notes.trim() || undefined,
      createdAt: editingCycle?.createdAt || nowISO,
      updatedAt: nowISO,
      updatedBy: adminUid
    };

    setSaving(true);
    try {
      await onSave(cycle, Boolean(editingCycle));
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save billing cycle.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCycle ? 'Edit Billing Cycle' : 'Add Billing Cycle'}
      subtitle={`Billing Period: ${periodRangeText || autoPeriodRange} (${periodKey})`}
      maxWidth="5xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        {/* ================================================================
            SECTION A: BILLING & COMPANY PAYOUT DETAILS (Step 1 of 3)
            ================================================================ */}
        <section className="rounded-2xl border border-[#e6dcce] bg-white p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e6dcce]">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
              <h4 className="text-xs sm:text-sm font-heading font-extrabold tracking-wide uppercase text-[#1a1208]">
                Section A: Billing & Company Payout Details
              </h4>
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
              Step 1 of 3
            </span>
          </div>

          {/* Month/Year, Toggle, Payment Date */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-end">
            <div className="lg:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Billing Month & Year</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedMonth}
                  onChange={e => handleCycleChange(selectedYear, Number(e.target.value), selectedPeriodNum)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs font-medium"
                >
                  {MONTHS.map(item => (
                    <option key={item.m} value={item.m}>{item.name}</option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={e => handleCycleChange(Number(e.target.value), selectedMonth, selectedPeriodNum)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono font-medium"
                >
                  {availableYears.map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Bi-Monthly Cycle Toggle</label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                <button
                  type="button"
                  onClick={() => handleCycleChange(selectedYear, selectedMonth, 1)}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    selectedPeriodNum === 1
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  15th of Month
                </button>
                <button
                  type="button"
                  onClick={() => handleCycleChange(selectedYear, selectedMonth, 2)}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    selectedPeriodNum === 2
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  End of Month
                </button>
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">Payment Date (Auto)</label>
                <span className="text-[11px] text-slate-500 font-medium">
                  {selectedPeriodNum === 1 ? 'Exact 15th' : `${endDay}th of month`}
                </span>
              </div>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono"
              />
            </div>
          </div>

          {/* Period Range Text */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-bold text-slate-700">Payment Received For Period (Range Text)</label>
              <button
                type="button"
                onClick={() => setPeriodRangeText(autoPeriodRange)}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Reset to auto: "{autoPeriodRange}"
              </button>
            </div>
            <input
              type="text"
              value={periodRangeText}
              onChange={e => setPeriodRangeText(e.target.value)}
              placeholder={autoPeriodRange}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs sm:text-sm font-medium"
            />
          </div>

          {/* 5-Column Company Rate / Parcels / Gross / TDS / Payment Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
            {/* Company Rate */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Company Rate <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-slate-500">₹/parcel</span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 20"
                  value={companyRate}
                  onChange={e => setCompanyRate(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">Per parcel rate</p>
            </div>

            {/* Company Parcels */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Company Parcels <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-slate-500">Billed</span>
              </div>
              <div className="relative">
                <Package className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 2600"
                  value={companyParcels}
                  onChange={e => setCompanyParcels(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">Billed parcel count</p>
            </div>

            {/* Gross Amount */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Gross Amount <span className="text-rose-500">*</span>
                </label>
                {grossManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setGrossManuallyEdited(false);
                      setGrossAmount('');
                    }}
                    className="text-[10px] font-semibold text-indigo-600 hover:underline"
                  >
                    Auto
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={`Auto: ${autoGross}`}
                  value={grossManuallyEdited ? grossAmount : autoGross > 0 ? String(autoGross) : ''}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '') {
                      setGrossManuallyEdited(false);
                      setGrossAmount('');
                    } else {
                      setGrossManuallyEdited(true);
                      setGrossAmount(val);
                    }
                  }}
                  className="w-full pl-7 pr-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                {grossManuallyEdited ? 'Manual override' : 'Parcels × Rate'}
              </p>
            </div>

            {/* Total TDS (2%) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-purple-700">Total TDS (2%)</label>
                <span className="px-1.5 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-700 text-[9px] font-bold uppercase">
                  Auto
                </span>
              </div>
              <div className="w-full px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-xs font-extrabold text-purple-700 font-mono tabular-nums">
                {formatINRWithDecimals(tdsAmount)}
              </div>
              <p className="text-[10px] text-purple-600 mt-1">Gross × 0.02</p>
            </div>

            {/* Payment Amount (Net Recd.) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-emerald-700">Payment Amount</label>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold">
                  Net Recd.
                </span>
              </div>
              <div className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-700 font-mono tabular-nums">
                {formatINRWithDecimals(paymentAmount)}
              </div>
              <p className="text-[10px] text-emerald-600 mt-1">Gross - 2% TDS</p>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION B: EMPLOYEE (DELIVERY BOY) PAYOUTS & PARCELS (Step 2 of 3)
            ================================================================ */}
        <section className="rounded-2xl border border-[#e6dcce] bg-white p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#e6dcce]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-orange-600 shrink-0" />
                <h4 className="text-xs sm:text-sm font-heading font-extrabold tracking-wide uppercase text-[#1a1208]">
                  Section B: Employee (Delivery Boy) Payouts & Parcels
                </h4>
              </div>
              <p className="text-[11px] text-slate-600">
                Single number rate (e.g. <span className="font-bold text-[#1a1208]">16</span>) auto-calculates paid amount.
                Special characters (e.g. <span className="font-bold text-[#1a1208]">16,17</span>) enable manual paid amount entry.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                Step 2 of 3
              </span>
              <button
                type="button"
                onClick={handleAutoFillFromReports}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#fcf9f2] border border-orange-300 text-orange-700 hover:bg-orange-50 text-[11px] font-semibold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Fetch 15-Day Reports</span>
              </button>
              <button
                type="button"
                onClick={() => setIsManageNamesOpen(prev => !prev)}
                className="text-xs font-semibold text-indigo-600 hover:underline px-1"
              >
                Manage Master Names
              </button>
              <button
                type="button"
                onClick={handleAddEmployeeRow}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Employee Row</span>
              </button>
            </div>
          </div>

          {masterNamesNotice && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                {masterNamesNotice}{' '}
                <span className="text-amber-700">
                  (Publish updated <code className="font-mono">database.rules.json</code> in Firebase Console → Realtime Database → Rules.)
                </span>
              </span>
              <button
                type="button"
                onClick={loadRemoteMasterNames}
                disabled={masterNamesLoading}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 font-semibold shrink-0 disabled:opacity-50"
              >
                {masterNamesLoading ? 'Retrying...' : 'Retry'}
              </button>
            </div>
          )}

          {autoFillHint && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{autoFillHint}</span>
            </div>
          )}

          {/* Manage Master Names Drawer */}
          {isManageNamesOpen && (
            <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-indigo-900">Manage Delivery Boy Master Names</p>
                <button
                  type="button"
                  onClick={() => setIsManageNamesOpen(false)}
                  className="text-indigo-700 hover:text-indigo-950 p-0.5 rounded"
                  aria-label="Close master names panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter delivery boy full name..."
                  value={newMasterName}
                  onChange={e => setNewMasterName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMasterName();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <button
                  type="button"
                  onClick={handleAddMasterName}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {customMasterNames.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {customMasterNames.map(name => (
                    <span
                      key={name}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-xs font-medium text-slate-800"
                    >
                      <span>{name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMasterName(name)}
                        className="text-slate-400 hover:text-rose-600"
                        aria-label={`Remove ${name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-600">
                  Portal user names are included automatically. Add any extra names here.
                </p>
              )}
            </div>
          )}

          {/* Employee Payout Rows */}
          <div className="space-y-3">
            {employeeRows.map((row, index) => {
              const singleRate = isSingleNumericRate(row.rate);
              const calculatedPaid = getRowPaidAmount(row);
              const hasManualRate = row.rate.trim().length > 0 && !singleRate;

              return (
                <div
                  key={row.id}
                  className={`p-3.5 sm:p-4 rounded-xl border transition-colors ${
                    row.dontPay
                      ? 'bg-rose-50/40 border-rose-200'
                      : 'bg-[#fcf9f2]/50 border-[#e6dcce]'
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    {/* Name */}
                    <div className="lg:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Delivery Boy #{index + 1} Name <span className="text-rose-500">*</span>
                      </label>
                      {masterNameOptions.length > 0 ? (
                        <select
                          value={row.name}
                          onChange={e => handleSelectEmployeeName(row.id, e.target.value)}
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs font-medium"
                        >
                          <option value="">Select delivery boy...</option>
                          {masterNameOptions.map(name => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="Delivery boy name"
                          value={row.name}
                          onChange={e => updateEmployeeRow(row.id, { name: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                        />
                      )}
                    </div>

                    {/* Parcels Delivered */}
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Parcels Delivered <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="e.g. 1500"
                        value={row.parcelsDelivered}
                        onChange={e => updateEmployeeRow(row.id, { parcelsDelivered: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums"
                      />
                    </div>

                    {/* Rate (₹/Parcel) */}
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Rate (₹/Parcel) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 16 or 16,17"
                        value={row.rate}
                        onChange={e => updateEmployeeRow(row.id, { rate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono"
                      />
                    </div>

                    {/* Paid Amount (₹) */}
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Paid Amount (₹) <span className="text-rose-500">*</span>
                      </label>
                      {singleRate ? (
                        <div className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-[#1a1208] font-mono tabular-nums">
                          {formatINRWithDecimals(calculatedPaid)}
                        </div>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Enter manual amt"
                          value={row.manualPaidAmount}
                          onChange={e => updateEmployeeRow(row.id, { manualPaidAmount: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums"
                        />
                      )}
                    </div>

                    {/* Payout Issue (Don't Pay) Toggle */}
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Payout Issue <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => updateEmployeeRow(row.id, { dontPay: !row.dontPay })}
                        aria-pressed={row.dontPay}
                        className={`w-full py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                          row.dontPay
                            ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{row.dontPay ? "Don't Pay (On)" : "Don't Pay"}</span>
                      </button>
                    </div>

                    {/* Delete Row */}
                    <div className="lg:col-span-1 flex lg:justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveEmployeeRow(row.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                        title="Remove employee row"
                        aria-label={`Remove Delivery Boy #${index + 1}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 mt-2">
                    {singleRate
                      ? `Auto-calculated: ${Number(row.parcelsDelivered) || 0} × ₹${row.rate.trim()} = ${formatINRWithDecimals(calculatedPaid)}`
                      : hasManualRate
                      ? 'Manual paid amount mode enabled (multi-tier/special rate).'
                      : 'Enter per-parcel rate (e.g. 16 for auto-calc, or 16,17 for manual paid amount)'}
                    {row.dontPay && (
                      <span className="ml-2 text-rose-600 font-semibold">
                        • Excluded from Total Paid to Delivery Boys
                      </span>
                    )}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Delivery Boys Aggregation Banner */}
          <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-amber-900">Delivery Boys Aggregation:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-bold text-[11px]">
                {activeEmployeeCount} {activeEmployeeCount === 1 ? 'Employee' : 'Employees'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums">
              <span className="text-slate-700 font-sans">
                All Employees Parcels:{' '}
                <strong className="font-mono text-[#1a1208]">{allEmployeesParcels.toLocaleString('en-IN')}</strong>
              </span>
              <span className="text-amber-900 font-sans">
                Total Paid to Delivery Boys:{' '}
                <strong className="font-mono text-amber-900">{formatINRWithDecimals(totalPaidToDeliveryBoys)}</strong>
              </span>
              {heldPayoutTotal > 0 && (
                <span className="text-rose-700 font-sans">
                  Held:{' '}
                  <strong className="font-mono text-rose-700">{formatINRWithDecimals(heldPayoutTotal)}</strong>
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION C: RECONCILIATION, LOSS / EXTRA & NET PROFIT (Step 3 of 3)
            ================================================================ */}
        <section className="rounded-2xl border border-[#e6dcce] bg-white p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e6dcce]">
            <h4 className="text-xs sm:text-sm font-heading font-extrabold tracking-wide uppercase text-[#1a1208]">
              Section C: Reconciliation & Net Profit Summary
            </h4>
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
              Step 3 of 3
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Loss / Extra Adjustment (₹)
                </label>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAdjustmentMode('extra')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                      !isManualLossMode && numericManualLossExtra > 0
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                    }`}
                  >
                    + Extra
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustmentMode('loss')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                      isManualLossMode
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                    }`}
                  >
                    − Loss
                  </button>
                  {autoLossExtra !== 0 && (
                    <span
                      className={`text-[10px] font-bold border px-1.5 py-0.5 rounded ${
                        autoLossExtra < 0
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      Auto {autoLossExtra > 0 ? `+${formatINRWithDecimals(autoLossExtra)}` : formatINRWithDecimals(autoLossExtra)}
                    </span>
                  )}
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                placeholder="e.g. -500 for loss or 500 for extra"
                value={lossExtra}
                onChange={e => setLossExtra(sanitizeSignedInput(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl glass-input text-xs font-mono tabular-nums ${
                  isManualLossMode
                    ? 'border-rose-300 text-rose-700 focus:border-rose-500'
                    : numericManualLossExtra > 0
                    ? 'border-emerald-300 text-emerald-700 focus:border-emerald-500'
                    : ''
                }`}
              />
              <p className="text-[10px] text-slate-500 mt-1">
                {derived.missingParcelAmount !== 0 || heldPayoutTotal > 0 ? (
                  <>
                    Auto:{' '}
                    {derived.missingParcelAmount !== 0 && (
                      <span>
                        {derived.missingParcels} × ₹{derived.effectiveCompanyRate} ={' '}
                        {derived.missingParcelAmount > 0
                          ? `+${formatINRWithDecimals(derived.missingParcelAmount)}`
                          : formatINRWithDecimals(derived.missingParcelAmount)}
                      </span>
                    )}
                    {derived.missingParcelAmount !== 0 && heldPayoutTotal > 0 && <span> + </span>}
                    {heldPayoutTotal > 0 && (
                      <span>+{formatINRWithDecimals(heldPayoutTotal)} unpaid DB</span>
                    )}
                    . Optional manual +/- adds on top.
                  </>
                ) : (
                  "Missing Parcels × Company Rate and unpaid (Don't Pay) payouts auto-calculate into Loss / Extra."
                )}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Notes (optional)</label>
              <input
                type="text"
                placeholder="Invoice reference or adjustment note..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-600">Missing Parcels</p>
              <p className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${
                derived.missingParcels < 0
                  ? 'text-rose-700'
                  : derived.missingParcels > 0
                  ? 'text-emerald-700'
                  : 'text-[#1a1208]'
              }`}>
                {derived.missingParcels}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-[10px] font-bold uppercase text-blue-700">Net Payment</p>
              <p className="text-sm font-extrabold font-mono tabular-nums text-blue-700 mt-0.5">
                {formatINRWithDecimals(derived.netPayment)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
              <p className="text-[10px] font-bold uppercase text-purple-700">DB Paid Total</p>
              <p className="text-sm font-extrabold font-mono tabular-nums text-purple-700 mt-0.5">
                {formatINRWithDecimals(totalPaidToDeliveryBoys)}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${
              derived.lossExtra < 0
                ? 'bg-rose-50 border-rose-200'
                : derived.lossExtra > 0
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-amber-50 border-amber-200'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <p className={`text-[10px] font-bold uppercase ${
                  derived.lossExtra < 0
                    ? 'text-rose-700'
                    : derived.lossExtra > 0
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}>
                  Loss / Extra
                </p>
                {derived.lossExtra !== 0 && (
                  <span className={`text-[9px] font-bold uppercase ${
                    derived.lossExtra > 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}>
                    {derived.lossExtra > 0 ? 'Extra' : 'Loss'}
                  </span>
                )}
              </div>
              <p className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${
                derived.lossExtra < 0
                  ? 'text-rose-700'
                  : derived.lossExtra > 0
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}>
                {derived.lossExtra > 0 ? `+${formatINRWithDecimals(derived.lossExtra)}` : formatINRWithDecimals(derived.lossExtra)}
              </p>
            </div>
            <div className={`col-span-2 sm:col-span-1 p-3 rounded-xl border ${
              derived.netProfit >= 0
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-rose-50 border-rose-200'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <p className={`text-[10px] font-bold uppercase ${
                  derived.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}>
                  Net Profit
                </p>
                {derived.netProfit !== 0 && (
                  <span className={`text-[9px] font-bold uppercase ${
                    derived.netProfit > 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}>
                    {derived.netProfit > 0 ? 'Profit' : 'Loss'}
                  </span>
                )}
              </div>
              <p className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${
                derived.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}>
                {derived.netProfit > 0
                  ? `+${formatINRWithDecimals(derived.netProfit)}`
                  : formatINRWithDecimals(derived.netProfit)}
              </p>
            </div>
          </div>
        </section>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e6dcce]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingCycle ? 'Update Billing Cycle' : 'Save Billing Cycle'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
