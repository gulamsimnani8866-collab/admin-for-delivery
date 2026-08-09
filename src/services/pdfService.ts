import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DailyReport, UserProfile, SystemSettings, PeriodSummary } from '../types';
import { formatINR, getPeriodDateRange } from './calculationService';

/**
 * Generate a PDF for a 15-Day Period Report
 * Requirement 17: Company name, User name, User ID, Reporting period, Daily report table, Total parcels,
 * Completed parcels, Return parcels, Applied rates, Daily earnings, Total earnings, Verified earnings,
 * Payment status, Admin verification details, Generated date.
 */
export function generatePeriodPDFReport(
  summary: PeriodSummary,
  user: UserProfile,
  dailyReports: DailyReport[],
  settings: SystemSettings
): void {
  const doc = new jsPDF();
  const dateRange = getPeriodDateRange(summary.periodKey);

  // Header Banner
  doc.setFillColor(26, 18, 8); // CJP Dark Espresso
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.companyName || 'EXPRESS DELIVERY LOGISTICS', 14, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(249, 115, 22); // CJP Orange highlight
  doc.text('DELIVERY PARTNER - PERIOD PERFORMANCE REPORT', 14, 26);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 140, 26);

  // Document Details Box
  doc.setLineWidth(0.3);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 44, 182, 36, 2, 2, 'FD');

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('PARTNER INFORMATION', 18, 52);
  doc.text('REPORTING PERIOD', 115, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Name: ${user.name}`, 18, 60);
  doc.text(`Email/ID: ${user.email}`, 18, 66);
  doc.text(`Mobile: ${user.mobile}`, 18, 72);

  doc.text(`Period: ${dateRange.label}`, 115, 60);
  doc.text(`Dates: ${dateRange.startDate} to ${dateRange.endDate}`, 115, 66);
  doc.text(`Payment Status: ${summary.paymentStatus.toUpperCase()}`, 115, 72);

  // Stats Summary Grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('PERIOD METRICS SUMMARY', 14, 88);

  const statsTableData = [
    [
      `Total Days: ${summary.totalReportingDays}`,
      `Submitted: ${summary.reportsSubmitted}`,
      `Missing: ${summary.reportsMissing}`,
      `Completion Rate: ${Math.round((summary.reportsSubmitted / (summary.totalReportingDays || 1)) * 100)}%`
    ],
    [
      `Total Parcels: ${summary.totalParcels}`,
      `Completed: ${summary.completedParcels}`,
      `Returns: ${summary.returnParcels}`,
      `Return Rate: ${Math.round((summary.returnParcels / (summary.totalParcels || 1)) * 100)}%`
    ],
    [
      `Total Earnings: ${formatINR(summary.totalEarnings)}`,
      `Verified: ${formatINR(summary.verifiedEarnings)}`,
      `Pending: ${formatINR(summary.pendingEarnings)}`,
      `Applied Rates: ₹${settings.tier1Rate} / ₹${settings.tier2Rate}`
    ]
  ];

  autoTable(doc, {
    startY: 92,
    head: [],
    body: statsTableData,
    theme: 'plain',
    styles: { fontSize: 8, cellPadding: 3, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 45 },
      1: { cellWidth: 45 },
      2: { cellWidth: 45 },
      3: { cellWidth: 47 }
    }
  });

  // Daily Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const tableStartY = (doc as any).lastAutoTable.finalY + 8;
  doc.text('DAILY REPORTS BREAKDOWN', 14, tableStartY);

  const reportRows = dailyReports.map(r => [
    r.date,
    r.totalParcels.toString(),
    r.completedParcels.toString(),
    r.returnParcels.toString(),
    `₹${r.appliedRate}`,
    formatINR(r.earnings),
    r.verificationStatus.toUpperCase(),
    r.verifiedAt ? new Date(r.verifiedAt).toLocaleDateString() : '-'
  ]);

  autoTable(doc, {
    startY: tableStartY + 4,
    head: [['Date', 'Total', 'Completed', 'Return', 'Rate', 'Earnings', 'Status', 'Verified Date']],
    body: reportRows.length > 0 ? reportRows : [['No daily reports recorded for this period', '', '', '', '', '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.5 }
  });

  // Signoff & Authorization
  const finalY = (doc as any).lastAutoTable.finalY + 15;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('This is an official system-generated delivery reporting period document.', 14, finalY);
  doc.text(`Authorized by: ${settings.companyName} Operations Admin`, 14, finalY + 5);

  doc.save(`Period_Report_${user.name.replace(/\s+/g, '_')}_${summary.periodKey}.pdf`);
}
