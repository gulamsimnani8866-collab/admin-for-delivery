import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { UserProfile } from '../../types';
import { updateUserProfile } from '../../services/firebaseService';
import { logAdminAction } from '../../services/auditService';
import { useAuth } from '../../context/AuthContext';
import { Save, UserCheck } from 'lucide-react';

interface EditUserModalProps {
  user: UserProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (updated: UserProfile) => void;
}

export const EditUserModal: React.FC<EditUserModalProps> = ({ user, isOpen, onClose, onUserUpdated }) => {
  const { adminProfile } = useAuth();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [status, setStatus] = useState<'active' | 'disabled'>('active');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setMobile(user.mobile || '');
      setStatus(user.accountStatus || 'active');
    }
  }, [user]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const updates = {
      name,
      mobile,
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
    <Modal isOpen={isOpen} onClose={onClose} title="Edit User Details" subtitle={`Updating record for ${user.email}`}>
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {/* Hidden decoy fields to prevent browser auto-paste */}
        <input type="text" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />
        <input type="password" style={{ display: 'none' }} tabIndex={-1} aria-hidden="true" />

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">User ID / Email</label>
          <input
            type="text"
            disabled
            autoComplete="off"
            value={user.email}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs opacity-60 cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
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

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
          <input
            type="text"
            required
            autoComplete="off"
            name="edit_user_mobile"
            value={mobile}
            onChange={e => setMobile(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
          <select
            value={status}
            onChange={e => setStatus(e.target.value as 'active' | 'disabled')}
            className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
          >
            <option value="active" className="bg-white text-slate-900">Active</option>
            <option value="disabled" className="bg-white text-slate-900">Disabled (Access Blocked)</option>
          </select>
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
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
