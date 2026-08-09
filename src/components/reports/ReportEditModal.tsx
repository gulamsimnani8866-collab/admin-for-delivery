import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { DailyReport, SystemSettings } from '../../types';
import { updateReportData } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { calculateEarnings } from '../../services/calculationService';
import { Save, AlertTriangle } from 'lucide-react';

interface ReportEditModalProps {
  report: DailyReport | null;
  isOpen: boolean;
  onClose: () => void;
  settings: SystemSettings;
  onReportUpdated: () => void;
}

export const ReportEditModal: React.FC<ReportEditModalProps> = ({
  report,
  isOpen,
  onClose,
  settings,
  onReportUpdated
}) => {
  const { adminProfile } = useAuth();
  const [totalParcels, setTotalParcels] = useState<number>(0);
  const [completedParcels, setCompletedParcels] = useState<number>(0);
  const [returnParcels, setReturnParcels] = useState<number>(0);
  const [screenshotUrl, setScreenshotUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (report) {
      setTotalParcels(report.totalParcels);
      setCompletedParcels(report.completedParcels);
      setReturnParcels(report.returnParcels);
      setScreenshotUrl(report.screenshotUrl || '');
    }
  }, [report]);

  if (!report) return null;

  const { rate, totalEarnings } = calculateEarnings(completedParcels, settings);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Requirement 12: Automatically sets verificationStatus to 'pending'
      await updateReportData(
        report.id,
        report.userId,
        {
          totalParcels: Number(totalParcels),
          completedParcels: Number(completedParcels),
          returnParcels: Number(returnParcels),
          screenshotUrl
        },
        settings
      );

      if (adminProfile) {
        await logAdminAction(
          adminProfile.uid,
          adminProfile.email,
          'REPORT_EDITED',
          report.id,
          `${report.userName} (${report.date})`,
          { completedParcels, earnings: totalEarnings, autoStatus: 'pending' }
        );
      }

      onReportUpdated();
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Daily Report Data"
      subtitle="Editing report data automatically resets status to PENDING for re-verification."
    >
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {/* Requirement 12 Notice */}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Notice: Saving edits will reset verificationStatus to <b>PENDING</b>.</span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Total Parcels</label>
            <input
              type="number"
              min={0}
              required
              value={totalParcels}
              onChange={e => setTotalParcels(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl glass-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Completed</label>
            <input
              type="number"
              min={0}
              required
              value={completedParcels}
              onChange={e => setCompletedParcels(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl glass-input text-xs text-emerald-600 font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Returns</label>
            <input
              type="number"
              min={0}
              required
              value={returnParcels}
              onChange={e => setReturnParcels(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl glass-input text-xs text-rose-600 font-bold"
            />
          </div>
        </div>

        {/* Calculated Preview */}
        <div className="p-3 rounded-xl bg-[#fbf7ee] border border-[#e6dcce] flex justify-between items-center text-xs">
          <div>
            <span className="text-slate-500">Applied Rate Tier: </span>
            <span className="font-bold text-orange-600">₹{rate} / parcel</span>
          </div>
          <div>
            <span className="text-slate-500">Recalculated Earnings: </span>
            <span className="font-bold text-emerald-600">₹{totalEarnings}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Screenshot URL Proof</label>
          <input
            type="url"
            value={screenshotUrl}
            onChange={e => setScreenshotUrl(e.target.value)}
            placeholder="https://image-host.com/proof.jpg"
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 hover:opacity-90 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save & Set to Pending</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
