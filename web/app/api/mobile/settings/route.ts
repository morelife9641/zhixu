import { eq } from 'drizzle-orm';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { teamMembers, teamModules, users } from '@/lib/db/schema';
import { isModuleId, moduleCatalog } from '@/lib/modules/registry';

export async function GET(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });

  const [members, configuredModules] = await Promise.all([
    db.select({
      id: teamMembers.id,
      userId: users.id,
      name: users.name,
      phone: users.phone,
      email: users.email,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
    }).from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(eq(teamMembers.teamId, identity.team.id)),
    db.select({ moduleId: teamModules.moduleId, enabled: teamModules.enabled })
      .from(teamModules)
      .where(eq(teamModules.teamId, identity.team.id)),
  ]);
  const enabledModuleIds = configuredModules.filter((item) => item.enabled).map((item) => item.moduleId).filter(isModuleId);

  return Response.json({
    team: identity.team,
    currentUser: identity.user,
    currentRole: identity.role,
    permissions: { canManageMembers: identity.role === 'owner' },
    modules: moduleCatalog.map((module) => ({ ...module, enabled: enabledModuleIds.includes(module.id) })),
    members,
  });
}
