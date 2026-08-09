import React, { useState, useEffect } from 'react';
import { SystemSettings } from '../types';
import { updateSystemSettings } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';
import { useAuth } from '../context/AuthContext';
import { Settings, Save, ShieldCheck, Zap } from 'lucide-react';

interface SystemSettingsPageProps {
  settings: SystemSettings;
  onSettingsUpdated: (newSettings: SystemSettings) => void;
}

export const SystemSettingsPage: React.FC<SystemSettingsPageProps> = ({
  settings,
  onSettingsUpdated
}) => {
  const { adminProfile } = useAuth();
  const [tier1Rate, setTier1Rate] = useState<number>(settings.tier1Rate);
  const [tier2Rate, setTier2Rate] = useState<number>(settings.tier2Rate);
  const [tierThreshold, setTierThreshold] = useState<number>(settings.tierThreshold);

  const [companyName, setCompanyName] = useState<string>(settings.companyName);
  const [companyAddress, setCompanyAddress] = useState<string>(settings.companyAddress);
  const [supportEmail, setSupportEmail] = useState<string>(settings.supportEmail);

  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setTier1Rate(settings.tier1Rate);
    setTier2Rate(settings.tier2Rate);
    setTierThreshold(settings.tierThreshold);
    setCompanyName(settings.companyName);
    setCompanyAddress(settings.companyAddress);
    setSupportEmail(settings.supportEmail);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminProfile) return;

    setLoading(true);
    setSavedSuccess(false);

    const newSettings: SystemSettings = {
      ...settings,
      tier1Rate: Number(tier1Rate),
      tier2Rate: Number(tier2Rate),
      tierThreshold: Number(tierThreshold),
      companyName,
      companyAddress,
      supportEmail,
      updatedAt: new Date().toISOString(),
      updatedBy: adminProfile.uid
    };

    try {
      await updateSystemSettings(newSettings, adminProfile.uid);
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'SETTINGS_UPDATED',
        'systemSettings',
        'System Rate Parameters',
        { tier1Rate, tier2Rate, tierThreshold }
      );
      onSettingsUpdated(newSettings);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {savedSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <span>System Settings updated and audit log recorded.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-6">
        {/* Section 1: Tiered Compensation Settings */}
        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm space-y-3 sm:space-y-4">
          <div className="flex items-center space-x-2">
            <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-heading font-bold text-[#1a1208]">Rate Tier Configurations</h3>
          </div>
          <p className="text-xs text-slate-600">
            Configure parcel earnings thresholds. Rates are automatically evaluated during verification.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-1 sm:pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tier 1 Rate (&lt; Threshold)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-600 font-bold text-xs">₹</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={tier1Rate}
                  onChange={e => setTier1Rate(Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-1.5 rounded-xl glass-input text-xs font-mono font-bold tabular-nums"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-mono">Default: ₹16 per parcel</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tier Threshold (Parcels)
              </label>
              <input
                type="number"
                min={1}
                required
                value={tierThreshold}
                onChange={e => setTierThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono font-bold tabular-nums"
              />
              <p className="text-[10px] text-slate-500 mt-1 font-mono">Default: 70 completed parcels</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tier 2 Rate (≥ Threshold)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 font-bold text-xs">₹</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={tier2Rate}
                  onChange={e => setTier2Rate(Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-1.5 rounded-xl glass-input text-xs font-mono font-bold tabular-nums"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-mono">Default: ₹17 per parcel</p>
            </div>
          </div>
        </div>

        {/* Section 2: Reporting Period Rule Definitions */}
        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm space-y-3 sm:space-y-4">
          <h3 className="text-sm sm:text-base font-heading font-bold text-[#1a1208]">Automatic 15-Day Reporting Periods</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
            <div className="p-3.5 sm:p-4 rounded-xl bg-orange-50/60 border border-orange-200">
              <p className="font-bold text-orange-700 font-mono">PERIOD 1 RULE</p>
              <p className="text-slate-700 mt-1">1st → 15th day of every calendar month.</p>
            </div>
            <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50/60 border border-amber-200">
              <p className="font-bold text-amber-700 font-mono">PERIOD 2 RULE</p>
              <p className="text-slate-700 mt-1">16th → Last day of month (Auto detects 28/29/30/31 days).</p>
            </div>
          </div>
        </div>

        {/* Section 3: PDF & Company Information */}
        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm space-y-3 sm:space-y-4">
          <h3 className="text-sm sm:text-base font-heading font-bold text-[#1a1208]">PDF Report & Branding Information</h3>

          <div className="space-y-3 sm:space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Organization Title</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Support Email Address</label>
                <input
                  type="email"
                  required
                  value={supportEmail}
                  onChange={e => setSupportEmail(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Headquarters Address</label>
                <input
                  type="text"
                  required
                  value={companyAddress}
                  onChange={e => setCompanyAddress(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-orange-500/20 hover:opacity-90 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Save System Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
};
