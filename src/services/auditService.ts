import { addAuditLog } from './firebaseService';
import { AuditLog } from '../types';

export async function logAdminAction(
  adminUid: string,
  adminEmail: string,
  action: AuditLog['action'],
  targetId?: string,
  targetName?: string,
  metadata?: Record<string, any>
): Promise<void> {
  await addAuditLog({
    adminUid,
    adminEmail,
    action,
    targetId,
    targetName,
    metadata
  });
}
