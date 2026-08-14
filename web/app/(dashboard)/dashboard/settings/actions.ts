'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, teamMembers, users } from '@/lib/db/schema';
import { getTeamForUser, getTeamMembershipForUser, getUser } from '@/lib/db/queries';

const roleSchema = z.object({
  memberId: z.coerce.number().int().positive(),
  role: z.enum(['member', 'warehouse_manager']),
});

export type RoleActionState = { error?: string; success?: string };

export async function updateTeamMemberRole(
  _state: RoleActionState,
  formData: FormData
): Promise<RoleActionState> {
  const parsed = roleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: '成员权限参数不正确' };

  const [user, team, membership] = await Promise.all([
    getUser(),
    getTeamForUser(),
    getTeamMembershipForUser(),
  ]);
  if (!user || !team || membership?.role !== 'owner') {
    return { error: '只有企业所有者可以调整成员权限' };
  }

  const [target] = await db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      role: teamMembers.role,
      name: users.name,
      phone: users.phone,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.id, parsed.data.memberId), eq(teamMembers.teamId, team.id)))
    .limit(1);
  if (!target) return { error: '成员不存在' };
  if (target.role === 'owner' || target.userId === user.id) {
    return { error: '不能修改企业所有者或自己的权限' };
  }

  const roleName = parsed.data.role === 'warehouse_manager' ? '仓库管理员' : '普通成员';
  await db.transaction(async (tx) => {
    await tx
      .update(teamMembers)
      .set({ role: parsed.data.role })
      .where(eq(teamMembers.id, target.id));
    await tx.insert(activityLogs).values({
      teamId: team.id,
      userId: user.id,
      action: ActivityType.UPDATE_MEMBER_ROLE,
      source: 'web',
      detail: `将${target.name || target.phone || '成员'}设为${roleName}`,
    });
  });

  revalidatePath('/dashboard/settings');
  return { success: `已将${target.name || target.phone || '成员'}设为${roleName}` };
}
