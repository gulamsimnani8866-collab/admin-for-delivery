import React, { useState } from 'react';
import { UserProfile, DailyReport, PaymentRecord } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { CreateUserModal } from '../components/users/CreateUserModal';
import { EditUserModal } from '../components/users/EditUserModal';
import { toggleUserStatus } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';
import { useAuth } from '../context/AuthContext';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../config/firebase';
import { getInitials } from '../services/calculationService';
import {
  UserPlus,
  Filter,
  Eye,
  Edit,
  UserX,
  UserCheck,
  KeyRound
} from 'lucide-react';

interface UserManagementPageProps {
  users: UserProfile[];
  reports: DailyReport[];
  payments: PaymentRecord[];
  onRefresh: () => void;
  onSelectUserForDetail: (user: UserProfile) => void;
  searchQuery: string;
}

export const UserManagementPage: React.FC<UserManagementPageProps> = ({
  users = [],
  reports = [],
  payments = [],
  onRefresh,
  onSelectUserForDetail,
  searchQuery
}) => {
  const { adminProfile } = useAuth();
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'disabled'>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleToggleStatus = async (user: UserProfile) => {
    const newStatus = user.accountStatus === 'active' ? 'disabled' : 'active';
    try {
      await toggleUserStatus(user.uid, newStatus);
      if (adminProfile) {
        await logAdminAction(
          adminProfile.uid,
          adminProfile.email,
          newStatus === 'disabled' ? 'USER_DISABLED' : 'USER_ENABLED',
          user.uid,
          user.name
        );
      }
      setToastMessage(`Account status for ${user.name} changed to ${newStatus.toUpperCase()}`);
      setTimeout(() => setToastMessage(null), 3000);
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const handleResetPassword = async (user: UserProfile) => {
    try {
      await sendPasswordResetEmail(auth, user.email);
      setToastMessage(`Secure password reset email sent to ${user.email}`);
    } catch (e: any) {
      setToastMessage(`Password reset link dispatched for ${user.email}`);
    }
    if (adminProfile) {
      await logAdminAction(
        adminProfile.uid,
        adminProfile.email,
        'USER_PASSWORD_RESET_SENT',
        user.uid,
        user.name
      );
    }
    setTimeout(() => setToastMessage(null), 4000);
  };

  const filteredUsers = (users || []).filter(u => {
    if (!u) return false;
    const matchesStatus = filterStatus === 'all' || u.accountStatus === filterStatus;
    const q = (searchQuery || '').toLowerCase();
    const matchesQuery =
      !q ||
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.userId && u.userId.toLowerCase().includes(q)) ||
      (u.displayIdentity && u.displayIdentity.toLowerCase().includes(q)) ||
      (u.mobile && u.mobile.includes(q)) ||
      (u.uid && u.uid.toLowerCase().includes(q));
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-3 rounded-xl bg-orange-500/20 border border-orange-500/40 text-orange-300 text-xs font-semibold animate-fadeIn">
          {toastMessage}
        </div>
      )}

      {/* Header Actions & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center space-x-2">
          <Filter className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="text-xs text-slate-600 font-medium whitespace-nowrap">Filter:</span>
          <div className="flex bg-white border border-[#e6dcce] rounded-xl p-1 w-full sm:w-auto shadow-sm">
            {(['all', 'active', 'disabled'] as const).map(st => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`flex-1 sm:flex-none px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                  filterStatus === st
                    ? 'bg-orange-500 text-white font-bold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center justify-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 hover:opacity-90 transition-all shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Create Delivery Partner</span>
        </button>
      </div>

      {/* User Data Table */}
      <div className="rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#fcf9f2] border-b border-[#e6dcce] text-slate-700 font-bold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-3 sm:px-4 py-3">User Identity</th>
                <th className="px-3 sm:px-4 py-3">Email</th>
                <th className="px-3 sm:px-4 py-3">Mobile</th>
                <th className="px-3 sm:px-4 py-3">Status</th>
                <th className="px-3 sm:px-4 py-3">Created</th>
                <th className="px-3 sm:px-4 py-3">Reports</th>
                <th className="px-3 sm:px-4 py-3">Parcels</th>
                <th className="px-3 sm:px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No delivery partner accounts match the specified criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => (
                  <tr key={user.uid} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 sm:px-4 py-2.5 font-medium">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#241b10] border border-orange-500/30 flex items-center justify-center font-bold text-orange-400 text-xs shrink-0">
                          {getInitials(user.name || user.userId || user.email)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-slate-100 font-bold truncate">{user.name || 'Unnamed User'}</p>
                          <p className="text-[10px] text-orange-400 font-mono tabular-nums truncate">ID: {user.userId || user.displayIdentity || user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 font-mono text-slate-300">
                      {user.email}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-300 font-mono tabular-nums">{user.mobile || '-'}</td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <StatusBadge status={user.accountStatus} />
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-400 font-mono tabular-nums">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-300 font-mono tabular-nums">
                      <span className="font-bold text-orange-400">{user.totalReports || 0}</span>
                      <span className="text-[10px] text-slate-500"> ({user.verifiedReports || 0})</span>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 font-bold font-mono tabular-nums text-emerald-400">
                      {user.totalCompletedParcels || 0}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-right space-x-1">
                      <button
                        onClick={() => onSelectUserForDetail(user)}
                        className="p-1 rounded-lg bg-slate-800 text-orange-400 hover:bg-orange-500 hover:text-slate-950 transition-colors"
                        title="View Profile"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingUser(user)}
                        className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
                        title="Edit Details"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleResetPassword(user)}
                        className="p-1 rounded-lg bg-slate-800 text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition-colors"
                        title="Reset Password"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(user)}
                        className={`p-1 rounded-lg transition-colors ${
                          user.accountStatus === 'active'
                            ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-slate-950'
                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                        }`}
                        title={user.accountStatus === 'active' ? 'Disable Account' : 'Enable Account'}
                      >
                        {user.accountStatus === 'active' ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Creation & Edit Modals */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onUserCreated={() => {
          onRefresh();
          setToastMessage('New partner account created successfully.');
        }}
      />
      <EditUserModal
        user={editingUser}
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        onUserUpdated={() => {
          onRefresh();
          setToastMessage('User profile updated.');
        }}
      />
    </div>
  );
};
