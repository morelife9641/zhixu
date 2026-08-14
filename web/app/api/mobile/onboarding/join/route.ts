import { and, eq, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileUser } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, invitations, teamMembers, teams } from '@/lib/db/schema';

const joinSchema = z.object({ inviteCode: z.string().trim().min(8).max(32) });

export async function POST(request: Request) {
  const user = await getMobileUser(request);
  if (!user?.phone) return Response.json({ error: '当前账号没有可用手机号' }, { status: 400 });
  const parsed = joinSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '邀请码格式不正确' }, { status: 400 });

  const invitation = await db
    .select({ id: invitations.id, teamId: teams.id, teamName: teams.name, role: invitations.role })
    .from(invitations)
    .innerJoin(teams, eq(teams.id, invitations.teamId))
    .where(and(
      eq(invitations.inviteCode, parsed.data.inviteCode.toUpperCase()),
      or(isNull(invitations.phone), eq(invitations.phone, user.phone)),
      eq(invitations.status, 'pending')
    ))
    .limit(1);
  const invite = invitation[0];
  if (!invite) return Response.json({ error: '邀请码无效、已被使用，或不属于当前手机号' }, { status: 404 });

  const existingMember = await db
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(and(eq(teamMembers.userId, user.id), eq(teamMembers.teamId, invite.teamId)))
    .limit(1);
  if (existingMember.length > 0) {
    return Response.json({ error: '你已经是该企业成员' }, { status: 409 });
  }

  await db.transaction(async (tx) => {
    await tx.insert(teamMembers).values({ userId: user.id, teamId: invite.teamId, role: invite.role });
    await tx.update(invitations).set({ status: 'accepted' }).where(eq(invitations.id, invite.id));
    await tx.insert(activityLogs).values({ teamId: invite.teamId, userId: user.id, action: ActivityType.ACCEPT_INVITATION });
  });

  return Response.json({ team: { id: invite.teamId, name: invite.teamName }, role: invite.role });
}
