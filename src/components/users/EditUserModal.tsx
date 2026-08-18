import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { UserProfile } from '../../types';
import { updateUserProfile } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { Save } from 'lucide-react';

interface EditUserModalProps {
  user: UserProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (updated: UserProfile) => void;
}

export const EditUserModal: React.FC<EditUserModalProps> = ({ user, isOpen, onClose, onUserUpdated }) => {
  const { adminProfile } = useAuth();
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [mobile, setMobile] = useState('');
  const [hubName, setHubName] = useState('');
  const [deliveryPartner, setDeliveryPartner] = useState<string>('Flipkart');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'active' | 'disabled'>('active');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmployeeId(user.employeeId || user.userId || '');
      setMobile(user.mobile || '');
      setHubName(user.hubName || '');
      setDeliveryPartner(user.deliveryPartner || 'Flipkart');
      setPassword(user.password || '');
      setStatus(user.accountStatus || 'active');
    }
  }, [user]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const updates: Partial<UserProfile> = {
      name: name.trim(),
      employeeId: employeeId.trim(),
      mobile: mobile.trim(),
      hubName: hubName.trim(),
      deliveryPartner,
      password: password.trim(),
      accountStatus: status
    };

    try {
      await updateUserProfile(user.uid, updates);
      if (adminProfile) {
        await logAdminAction(
          adminProfile.uid,
          adminProfile.email,
          'USER_EDITED',
          user.uid,
          name,
          updates
        );
      }
      const updatedUser: UserProfile = { ...user, ...updates };
      onUserUpdated(updatedUser);
      onClose();
    } catch (e) {
      console.error('Update error', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Delivery Partner Details" subtitle={`Updating record for ${user.email}`}>
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {/* Hidden decoy fields to prevent browser auto-paste */}
        <input type="text" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />
        <input type="password" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Email / User ID</label>
          <input
            type="text"
            disabled
            autoComplete="off"
            value={user.email}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs opacity-60 cursor-not-allowed font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
          <input
            type="text"
            required
            autoComplete="off"
            name="edit_user_full_name"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID</label>
            <input
              type="text"
              autoComplete="off"
              name="edit_user_employee_id"
              value={employeeId}
              onChange={e => setEmployeeId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
            <input
              type="tel"
              required
              autoComplete="off"
              name="edit_user_mobile"
              value={mobile}
              onChange={e => setMobile(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hub Name</label>
            <input
              type="text"
              autoComplete="off"
              name="edit_user_hub_name"
              value={hubName}
              onChange={e => setHubName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Partner Company</label>
            <select
              value={deliveryPartner}
              onChange={e => setDeliveryPartner(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-semibold"
            >
              <option value="Flipkart" className="bg-white text-slate-900">Flipkart</option>
              <option value="Shadowfax" className="bg-white text-slate-900">Shadowfax</option>
              <option value="Delhivery" className="bg-white text-slate-900">Delhivery</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password (Direct DB Auth)</label>
            <input
              type="text"
              autoComplete="off"
              name="edit_user_password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Account Status</label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value as 'active' | 'disabled')}
              className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
            >
              <option value="active" className="bg-white text-slate-900">Active</option>
              <option value="disabled" className="bg-white text-slate-900">Disabled (Access Blocked)</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 hover:opacity-90 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
