import React, { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { secondaryAuth } from '../../config/firebase';
import { Modal } from '../common/Modal';
import { createUserProfile } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { UserProfile } from '../../types';
import { formatLoginIdentityToEmail } from '../../services/calculationService';
import { UserPlus, ShieldAlert, Check, X, Eye, EyeOff, Lock } from 'lucide-react';

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: (newUser: UserProfile) => void;
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({ isOpen, onClose, onUserCreated }) => {
  const { adminProfile } = useAuth();
  const [name, setName] = useState('');
  const [identityInput, setIdentityInput] = useState(''); // Email OR Numeric User ID (e.g. 100001389287)
  const [employeeId, setEmployeeId] = useState('');
  const [mobile, setMobile] = useState('');
  const [hubName, setHubName] = useState('');
  const [deliveryPartner, setDeliveryPartner] = useState<'Flipkart' | 'Shadowfax' | 'Delhivery'>('Flipkart');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accountStatus, setAccountStatus] = useState<'active' | 'disabled'>('active');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Real-time Password Strength Analyzer
  const getPasswordStrength = (pass: string) => {
    const hasUpper = /[A-Z]/.test(pass);
    const hasLower = /[a-z]/.test(pass);
    const hasNumber = /[0-9]/.test(pass);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pass);
    const isMinLength = pass.length >= 6;

    const score = [hasUpper, hasLower, hasNumber, hasSpecial, isMinLength].filter(Boolean).length;

    let label = 'Weak';
    let color = 'bg-rose-500';
    let textColor = 'text-rose-600';
    let widthPercent = '20%';

    if (!pass) {
      label = 'Empty';
      color = 'bg-slate-200';
      textColor = 'text-slate-400';
      widthPercent = '0%';
    } else if (score <= 2) {
      label = 'Weak';
      color = 'bg-rose-500';
      textColor = 'text-rose-600';
      widthPercent = '33%';
    } else if (score === 3 || score === 4) {
      label = 'Medium';
      color = 'bg-amber-500';
      textColor = 'text-amber-600';
      widthPercent = '66%';
    } else if (score === 5) {
      label = 'Strong';
      color = 'bg-emerald-500';
      textColor = 'text-emerald-600';
      widthPercent = '100%';
    }

    return {
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      isMinLength,
      score,
      label,
      color,
      textColor,
      widthPercent
    };
  };

  const pwdStrength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIdentity = identityInput.trim();

    if (!name.trim() || !cleanIdentity || !mobile.trim() || !password) {
      setError('Please fill in all required fields (Full Name, Email/ID, Mobile, Password).');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const uid = cleanIdentity;
      const userEmail = cleanIdentity.includes('@') ? cleanIdentity : `${cleanIdentity}@partner.com`;

      // Create database profile record with complete details directly in Realtime Database (/users/{userId})
      const newUser: UserProfile = {
        uid,
        userId: cleanIdentity,
        email: userEmail,
        password: password, // Stored for simple direct Realtime DB lookup authentication in user panel
        employeeId: employeeId.trim() || cleanIdentity,
        displayIdentity: cleanIdentity,
        name: name.trim(),
        mobile: mobile.trim(),
        hubName: hubName.trim() || 'Central Hub',
        deliveryPartner: deliveryPartner,
        role: 'user',
        accountStatus,
        createdAt: new Date().toISOString(),
        totalReports: 0,
        verifiedReports: 0,
        pendingReports: 0,
        totalCompletedParcels: 0,
        totalReturns: 0,
        totalEarnings: 0,
        totalPaid: 0
      };

      await createUserProfile(newUser);

      if (adminProfile) {
        await logAdminAction(
          adminProfile.uid,
          adminProfile.email,
          'USER_CREATED',
          newUser.uid,
          newUser.name,
          {
            identity: cleanIdentity,
            email: userEmail,
            mobile: newUser.mobile,
            employeeId: newUser.employeeId,
            hubName: newUser.hubName,
            deliveryPartner: newUser.deliveryPartner
          }
        );
      }

      onUserCreated(newUser);

      // Reset form
      setName('');
      setIdentityInput('');
      setEmployeeId('');
      setMobile('');
      setHubName('');
      setDeliveryPartner('Flipkart');
      setPassword('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create delivery partner account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Delivery Partner Account"
      subtitle="Register a new delivery partner with complete profile credentials"
    >
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
        {/* Hidden decoy fields to prevent browser auto-paste / credential prefill */}
        <input type="text" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />
        <input type="password" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Full Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            autoComplete="off"
            name="new_partner_full_name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Saiyed Aadil"
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        {/* Email ID & Employee ID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email ID or User ID <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              name="new_partner_email_id"
              value={identityInput}
              onChange={e => setIdentityInput(e.target.value)}
              placeholder="e.g. 100001389287 or admin@yourdomain.com"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Employee ID
            </label>
            <input
              type="text"
              autoComplete="off"
              name="new_partner_employee_id"
              value={employeeId}
              onChange={e => setEmployeeId(e.target.value)}
              placeholder="e.g. EMP-98241"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>
        </div>

        {/* Mobile Number & Hub Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              required
              autoComplete="off"
              name="new_partner_mobile"
              value={mobile}
              onChange={e => setMobile(e.target.value)}
              placeholder="e.g. 8469461255"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hub Name
            </label>
            <input
              type="text"
              autoComplete="off"
              name="new_partner_hub_name"
              value={hubName}
              onChange={e => setHubName(e.target.value)}
              placeholder="e.g. Ahmedabad Central Hub"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            />
          </div>
        </div>

        {/* Delivery Partner & Account Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery Partner Company <span className="text-rose-500">*</span>
            </label>
            <select
              value={deliveryPartner}
              onChange={e => setDeliveryPartner(e.target.value as 'Flipkart' | 'Shadowfax' | 'Delhivery')}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-semibold"
            >
              <option value="Flipkart" className="bg-white text-slate-900">Flipkart</option>
              <option value="Shadowfax" className="bg-white text-slate-900">Shadowfax</option>
              <option value="Delhivery" className="bg-white text-slate-900">Delhivery</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Account Status
            </label>
            <select
              value={accountStatus}
              onChange={e => setAccountStatus(e.target.value as 'active' | 'disabled')}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            >
              <option value="active" className="bg-white text-slate-900">Active (Can log in)</option>
              <option value="disabled" className="bg-white text-slate-900">Disabled (Access Blocked)</option>
            </select>
          </div>
        </div>

        {/* Password Field with Password Strength Feature */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Password</span> <span className="text-rose-500">*</span>
            </label>
            {password && (
              <span className={`text-[11px] font-bold ${pwdStrength.textColor}`}>
                Strength: {pwdStrength.label}
              </span>
            )}
          </div>

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              name="new_partner_password_secure"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter secure password"
              className="w-full pl-3.5 pr-10 py-2 rounded-xl glass-input text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Strength Bar */}
          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${pwdStrength.color}`}
              style={{ width: pwdStrength.widthPercent }}
            />
          </div>

          {/* Password Requirements Checklist */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10px]">
            <div className={`flex items-center space-x-1 ${pwdStrength.hasUpper ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>
              {pwdStrength.hasUpper ? <Check className="w-3 h-3 text-emerald-500" /> : <X className="w-3 h-3 text-slate-300" />}
              <span>Capital Letter (A-Z)</span>
            </div>

            <div className={`flex items-center space-x-1 ${pwdStrength.hasLower ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>
              {pwdStrength.hasLower ? <Check className="w-3 h-3 text-emerald-500" /> : <X className="w-3 h-3 text-slate-300" />}
              <span>Small Letter (a-z)</span>
            </div>

            <div className={`flex items-center space-x-1 ${pwdStrength.hasNumber ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>
              {pwdStrength.hasNumber ? <Check className="w-3 h-3 text-emerald-500" /> : <X className="w-3 h-3 text-slate-300" />}
              <span>Number (0-9)</span>
            </div>

            <div className={`flex items-center space-x-1 ${pwdStrength.hasSpecial ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>
              {pwdStrength.hasSpecial ? <Check className="w-3 h-3 text-emerald-500" /> : <X className="w-3 h-3 text-slate-300" />}
              <span>Special Character (@#$%)</span>
            </div>

            <div className={`flex items-center space-x-1 ${pwdStrength.isMinLength ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>
              {pwdStrength.isMinLength ? <Check className="w-3 h-3 text-emerald-500" /> : <X className="w-3 h-3 text-slate-300" />}
              <span>Min 6 Characters</span>
            </div>
          </div>
        </div>

        {/* Modal Buttons */}
        <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 hover:opacity-90 transition-all disabled:opacity-50"
          >
            {loading ? (
              <span>Creating...</span>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Create Partner Account</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
