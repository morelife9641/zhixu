import type { MobileIdentity } from '@/lib/auth/mobile';
import type { ActivityType } from '@/lib/db/schema';

export function mobileAudit(identity: MobileIdentity, action: ActivityType, detail?: string, source = 'mini_program') {
  return {
    teamId: identity.team.id,
    userId: identity.user.id,
    action,
    source,
    detail: detail || null,
  };
}

export function canOperateInventory(role: string) {
  return role === 'owner' || role === 'warehouse_manager';
}
