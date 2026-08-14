import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, teamMembers, users } from '@/lib/db/schema';
import { mobileAudit } from '@/lib/audit/mobile';

const roleSchema = z.object({ role: z.enum(['member', 'warehouse_manager']) });

export async function PATCH(request: Request, context: { params: Promise<{ memberId: string }> }) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (identity.role !== 'owner') return Response.json({ error: '只有企业所有者可以管理成员权限' }, { status: 403 });

  const { memberId } = await context.params;
  const id = Number(memberId);
  const parsed = roleSchema.safeParse(await request.json());
  if (!Number.isInteger(id) || !parsed.success) return Response.json({ error: '成员权限信息不正确' }, { status: 400 });

  const [member] = await db
    .select({ id: teamMembers.id, userId: teamMembers.userId, role: teamMembers.role, name: users.name, phone: users.phone })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.id, id), eq(teamMembers.teamId, identity.team.id)))
    .limit(1);
  if (!member) return Response.json({ error: '成员不存在' }, { status: 404 });
  if (member.role === 'owner' || member.userId === identity.user.id) {
    return Response.json({ error: '不能在这里修改企业所有者的权限' }, { status: 400 });
  }

  const [updated] = await db.transaction(async (tx) => {
    const changed = await tx.update(teamMembers).set({ role: parsed.data.role }).where(eq(teamMembers.id, member.id)).returning();
    await tx.insert(activityLogs).values(mobileAudit(identity, ActivityType.UPDATE_MEMBER_ROLE, `${member.name || member.phone || '成员'} · ${parsed.data.role}`));
    return changed;
  });
  return Response.json({ member: updated });
}
