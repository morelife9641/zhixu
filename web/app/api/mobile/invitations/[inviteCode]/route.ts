import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db/drizzle';
import { invitations, teams, users } from '@/lib/db/schema';

export async function GET(_request: Request, context: { params: Promise<{ inviteCode: string }> }) {
  const { inviteCode } = await context.params;
  const normalizedCode = inviteCode.trim().toUpperCase();
  if (normalizedCode.length < 8 || normalizedCode.length > 32) {
    return Response.json({ error: '邀请码格式不正确' }, { status: 400 });
  }

  const [invitation] = await db
    .select({
      inviteCode: invitations.inviteCode,
      role: invitations.role,
      status: invitations.status,
      teamName: teams.name,
      inviterName: users.name,
    })
    .from(invitations)
    .innerJoin(teams, eq(teams.id, invitations.teamId))
    .innerJoin(users, eq(users.id, invitations.invitedBy))
    .where(and(eq(invitations.inviteCode, normalizedCode), eq(invitations.status, 'pending')))
    .limit(1);
  if (!invitation) return Response.json({ error: '邀请不存在或已被使用' }, { status: 404 });

  return Response.json({ invitation: { ...invitation, inviterName: invitation.inviterName || '企业管理员' } });
}
