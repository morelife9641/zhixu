import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { comparePasswords, signToken } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { teamMembers, teams, users } from '@/lib/db/schema';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: '请输入有效的邮箱和密码' }, { status: 400 });
  }

  const result = await db
    .select({ user: users, teamId: teamMembers.teamId, teamName: teams.name })
    .from(users)
    .innerJoin(teamMembers, eq(teamMembers.userId, users.id))
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(and(eq(users.email, parsed.data.email), isNull(users.deletedAt)))
    .limit(1);
  const account = result[0];

  if (!account || !(await comparePasswords(parsed.data.password, account.user.passwordHash))) {
    return Response.json({ error: '账号或密码不正确' }, { status: 401 });
  }

  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const token = await signToken({
    user: { id: account.user.id },
    expires: expires.toISOString(),
  });

  return Response.json({
    token,
    expiresAt: expires.toISOString(),
    user: { id: account.user.id, name: account.user.name, email: account.user.email },
    team: { id: account.teamId, name: account.teamName },
  });
}
