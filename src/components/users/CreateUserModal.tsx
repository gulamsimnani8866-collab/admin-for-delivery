import React, { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { secondaryAuth } from '../../config/firebase';
import { Modal } from '../common/Modal';
import { createUserProfile } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { UserProfile } from '../../types';
import { formatLoginIdentityToEmail } from '../../services/calculationService';
import { UserPlus, ShieldAlert } from 'lucide-react';

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: (newUser: UserProfile) => void;
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({ isOpen, onClose, onUserCreated }) => {
  const { adminProfile } = useAuth();
  const [identityInput, setIdentityInput] = useState(''); // Email OR Numeric User ID (e.g. 100001389287)
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [accountStatus, setAccountStatus] = useState<'active' | 'disabled'>('active');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIdentity = identityInput.trim();

    if (!cleanIdentity || !password || !name || !mobile) {
      setError('Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let uid = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      
      // Formats plain numeric/alphanumeric User ID (e.g. 100001389287) into valid Firebase Auth email
      const firebaseEmail = formatLoginIdentityToEmail(cleanIdentity);

      // Attempt Firebase Authentication creation using SECONDARY AUTH instance
      // so the current Admin session is NEVER signed out!
      try {
        const res = await createUserWithEmailAndPassword(secondaryAuth, firebaseEmail, password);
        uid = res.user.uid;
      } catch (authErr: any) {
        console.warn('Secondary auth notice:', authErr.message);
        if (authErr.code === 'auth/email-already-in-use') {
          throw new Error('An account with this Email or User ID already exists.');
        }
      }

      // Create database profile record with both custom User ID and formatted email
      const newUser: UserProfile = {
        uid,
        email: firebaseEmail,
        userId: cleanIdentity,
        displayIdentity: cleanIdentity,
        name,
        mobile,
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
          { identity: cleanIdentity, email: firebaseEmail, mobile: newUser.mobile }
        );
      }

      onUserCreated(newUser);
      // Reset form
      setIdentityInput('');
      setPassword('');
      setName('');
      setMobile('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create user account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Delivery Partner Account" subtitle="Register a new delivery partner using Email or User ID">
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {/* Hidden decoy fields to prevent browser auto-paste / credential prefill */}
        <input type="text" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />
        <input type="password" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
          <input
            type="text"
            required
            autoComplete="off"
            name="new_partner_name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Saiyed Aadil"
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email / User ID *</label>
            <input
              type="text"
              required
              autoComplete="off"
              name="new_partner_identity_no_autofill"
              value={identityInput}
              onChange={e => setIdentityInput(e.target.value)}
              placeholder="e.g. 100001389287 or partner@delivery.com"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              Supports both numeric User IDs (e.g. 100001389287) and standard email addresses.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number *</label>
            <input
              type="tel"
              required
              autoComplete="off"
              name="new_partner_mobile_no_autofill"
              value={mobile}
              onChange={e => setMobile(e.target.value)}
              placeholder="e.g. 8469461255"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Temporary Password *</label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            name="new_partner_pwd_no_autofill"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Handled securely by Firebase Authentication. Never stored in database.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Initial Account Status</label>
          <select
            value={accountStatus}
            onChange={e => setAccountStatus(e.target.value as 'active' | 'disabled')}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          >
            <option value="active" className="bg-white text-slate-900">Active (Can log in)</option>
            <option value="disabled" className="bg-white text-slate-900">Disabled (Access blocked)</option>
          </select>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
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
