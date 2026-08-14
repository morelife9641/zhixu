import { and, desc, eq } from 'drizzle-orm';
import { getMobileUser } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { invitations, teamMembers, teams } from '@/lib/db/schema';

export async function GET(request: Request) {
  const user = await getMobileUser(request);
  if (!user) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });

  const [memberships, pendingInvitations] = await Promise.all([
    db
      .select({ teamId: teams.id, teamName: teams.name, role: teamMembers.role })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(eq(teamMembers.userId, user.id)),
    user.phone
      ? db
          .select({
            inviteCode: invitations.inviteCode,
            role: invitations.role,
            teamName: teams.name,
          })
          .from(invitations)
          .innerJoin(teams, eq(teams.id, invitations.teamId))
          .where(and(eq(invitations.phone, user.phone), eq(invitations.status, 'pending')))
          .orderBy(desc(invitations.invitedAt))
      : [],
  ]);

  return Response.json({ user, memberships, pendingInvitations });
}
