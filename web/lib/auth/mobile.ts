import { and, eq, isNull } from 'drizzle-orm';
import { verifyToken } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { teamMembers, teams, users } from '@/lib/db/schema';
import { cookies } from 'next/headers';

export type MobileIdentity = {
  user: { id: number; name: string | null; email: string; phone: string | null };
  team: { id: number; name: string; industryPreset: string | null };
  role: string;
};

export async function getMobileUser(
  request: Request
): Promise<{ id: number; name: string | null; email: string; phone: string | null } | null> {
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : null;

  if (!token) return null;

  try {
    const session = await verifyToken(token);
    if (!session.user?.id || new Date(session.expires) < new Date()) {
      return null;
    }

    const result = await db
      .select({ id: users.id, name: users.name, email: users.email, phone: users.phone })
      .from(users)
      .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)))
      .limit(1);
    return result[0] || null;
  } catch {
    return null;
  }
}

async function getWebUser() {
  const sessionCookie = (await cookies()).get('session')?.value;
  if (!sessionCookie) return null;
  try {
    const session = await verifyToken(sessionCookie);
    if (!session.user?.id || new Date(session.expires) < new Date()) return null;
    const result = await db
      .select({ id: users.id, name: users.name, email: users.email, phone: users.phone })
      .from(users)
      .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)))
      .limit(1);
    return result[0] || null;
  } catch {
    return null;
  }
}

export async function getMobileIdentity(
  request: Request
): Promise<MobileIdentity | null> {
  const user = await getMobileUser(request) || await getWebUser();
  if (!user) return null;

  const result = await db
    .select({ teamId: teams.id, teamName: teams.name, industryPreset: teams.industryPreset, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(teamMembers.userId, user.id))
    .limit(1);
  const membership = result[0];
  if (!membership) return null;

  return {
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
    team: { id: membership.teamId, name: membership.teamName, industryPreset: membership.industryPreset },
    role: membership.role,
  };
}

export function getInventoryRequestSource(request: Request) {
  return request.headers.get('authorization')?.startsWith('Bearer ')
    ? 'mini_program'
    : 'web';
}
