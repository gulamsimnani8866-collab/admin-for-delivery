import React, { useState } from 'react';
import { AuditLog } from '../types';
import { History } from 'lucide-react';

interface AuditLogsPageProps {
  logs: AuditLog[];
  searchQuery: string;
}

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({ logs, searchQuery }) => {
  const [actionFilter, setActionFilter] = useState<string>('all');

  const filteredLogs = logs.filter(log => {
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      !q ||
      log.adminEmail.toLowerCase().includes(q) ||
      log.adminUid.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      (log.targetName && log.targetName.toLowerCase().includes(q));

    return matchesAction && matchesQuery;
  });

  const getActionBadgeColor = (action: string) => {
    if (action.includes('VERIFIED') || action.includes('ENABLED') || action.includes('CREATED')) {
      return 'bg-verified-soft text-verified border-verified-border';
    }
    if (action.includes('REJECTED') || action.includes('DISABLED') || action.includes('DELETED')) {
      return 'bg-exception-soft text-exception border-exception-border';
    }
    if (action.includes('PAYMENT') || action.includes('SETTINGS')) {
      return 'bg-route-soft text-route border-route-border';
    }
    return 'bg-subtle text-ink-secondary border-line-strong';
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Filter */}
      <div className="p-3 sm:p-4 rounded-xl bg-white border border-line glass-card shadow-sm flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <History className="w-4 h-4 text-route shrink-0" />
          <span className="text-xs text-ink-secondary font-medium whitespace-nowrap">Filter Action:</span>
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="px-2.5 py-1 rounded-xl glass-input text-xs w-full sm:w-auto text-ink"
          >
            <option value="all" className="bg-white text-ink">All Audit Actions</option>
            <option value="ADMIN_LOGIN" className="bg-white text-ink">Admin Login</option>
            <option value="USER_CREATED" className="bg-white text-ink">User Created</option>
            <option value="USER_DISABLED" className="bg-white text-ink">User Disabled</option>
            <option value="USER_ENABLED" className="bg-white text-ink">User Enabled</option>
            <option value="REPORT_VERIFIED" className="bg-white text-ink">Report Verified</option>
            <option value="REPORT_REJECTED" className="bg-white text-ink">Report Rejected</option>
            <option value="REPORT_EDITED" className="bg-white text-ink">Report Edited</option>
            <option value="PAYMENT_STATUS_CHANGED" className="bg-white text-ink">Payment Status Changed</option>
            <option value="SETTINGS_UPDATED" className="bg-white text-ink">Settings Updated</option>
          </select>
        </div>

        <div className="text-xs text-ink-secondary font-semibold font-mono tabular-nums">
          Total Logs Recorded: <span className="text-route font-bold">{filteredLogs.length}</span>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl bg-white border border-line glass-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#F9FAFB] border-b border-line text-ink-secondary uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="px-3 sm:px-4 py-3">Timestamp</th>
                <th className="px-3 sm:px-4 py-3">Admin Identity (UID)</th>
                <th className="px-3 sm:px-4 py-3">Action Executed</th>
                <th className="px-3 sm:px-4 py-3">Target Entity</th>
                <th className="px-3 sm:px-4 py-3">Metadata Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-muted font-sans">
                    No system audit logs match the current query.
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-[#F9FAFB] transition-colors">
                    <td className="px-3 sm:px-4 py-2.5 text-ink-muted text-[11px] font-mono tabular-nums">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-ink">
                      <p className="font-bold font-sans truncate">{log.adminEmail}</p>
                      <p className="text-[10px] text-ink-muted font-mono truncate">{log.adminUid}</p>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getActionBadgeColor(log.action)}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 font-sans font-semibold text-route">
                      {log.targetName || log.targetId || '-'}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-[11px] text-ink-muted max-w-xs truncate">
                      {log.metadata ? JSON.stringify(log.metadata) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
