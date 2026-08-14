import 'server-only';

import { eq } from 'drizzle-orm';
import { hashPassword } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, teamMembers, teams, users } from '@/lib/db/schema';
import devPhoneAllowlist from './dev-phone-allowlist.json';

export const DEV_PHONE_CODE = '123456';

export function isDevPhoneAuthAllowed(phone: string) {
  if (process.env.NODE_ENV === 'development') return true;
  const environmentAllowlist = (process.env.DEV_PHONE_ALLOWLIST || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return [...devPhoneAllowlist, ...environmentAllowlist].includes(phone);
}

export function getDevPhoneAuthCode() {
  return DEV_PHONE_CODE;
}

export async function findOrCreateDevPhoneUser(phone: string) {
  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.phone, phone))
    .limit(1);
  if (existingUser) return { user: existingUser, isNew: false };

  const [user] = await db
    .insert(users)
    .values({
      // The starter schema still requires email. This internal address is never
      // used for communication and can be replaced from account settings later.
      email: `${phone}@local.flowhub.invalid`,
      phone,
      passwordHash: await hashPassword(crypto.randomUUID()),
      role: 'owner',
    })
    .returning();
  if (!user) throw new Error('创建手机号账号失败');
  return { user, isNew: true };
}

// This bridge exists only to let us test the complete phone-account flow before
// a real SMS provider is configured. Callers must block it outside development.
export async function findOrCreateDevPhoneAccount(phone: string) {
  const existing = await db
    .select({ user: users, team: teams })
    .from(users)
    .leftJoin(teamMembers, eq(teamMembers.userId, users.id))
    .leftJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(users.phone, phone))
    .limit(1);

  if (existing[0]?.team) {
    return { user: existing[0].user, team: existing[0].team, isNew: false };
  }

  const { user } = await findOrCreateDevPhoneUser(phone);
  const [team] = await db
    .insert(teams)
    .values({ name: `${phone} 的工作区` })
    .returning();

  if (!user || !team) throw new Error('创建手机号账号失败');

  await db.insert(teamMembers).values({ userId: user.id, teamId: team.id, role: 'owner' });
  await db.insert(activityLogs).values([
    { teamId: team.id, userId: user.id, action: ActivityType.CREATE_TEAM },
    { teamId: team.id, userId: user.id, action: ActivityType.SIGN_UP },
  ]);

  return { user, team, isNew: true };
}
