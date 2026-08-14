import { desc, and, count, eq, isNull } from 'drizzle-orm';
import { db } from './drizzle';
import { activityLogs, teamMembers, teamModules, teams, users } from './schema';
import { ModuleId } from '@/lib/modules/registry';
import { getDefaultModulesForIndustry } from '@/lib/teams/industry';
import { isCategoryPresetId } from '@/lib/inventory/category-presets';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth/session';
import { cache } from 'react';

export const getUser = cache(async function getUser() {
  const sessionCookie = (await cookies()).get('session');
  if (!sessionCookie || !sessionCookie.value) {
    return null;
  }

  const sessionData = await verifyToken(sessionCookie.value);
  if (
    !sessionData ||
    !sessionData.user ||
    typeof sessionData.user.id !== 'number'
  ) {
    return null;
  }

  if (new Date(sessionData.expires) < new Date()) {
    return null;
  }

  const user = await db
    .select()
    .from(users)
    .where(and(eq(users.id, sessionData.user.id), isNull(users.deletedAt)))
    .limit(1);

  if (user.length === 0) {
    return null;
  }

  return user[0];
});

export async function getTeamByStripeCustomerId(customerId: string) {
  const result = await db
    .select()
    .from(teams)
    .where(eq(teams.stripeCustomerId, customerId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function updateTeamSubscription(
  teamId: number,
  subscriptionData: {
    stripeSubscriptionId: string | null;
    stripeProductId: string | null;
    planName: string | null;
    subscriptionStatus: string;
  }
) {
  await db
    .update(teams)
    .set({
      ...subscriptionData,
      updatedAt: new Date()
    })
    .where(eq(teams.id, teamId));
}

export async function getUserWithTeam(userId: number) {
  const result = await db
    .select({
      user: users,
      teamId: teamMembers.teamId
    })
    .from(users)
    .leftJoin(teamMembers, eq(users.id, teamMembers.userId))
    .where(eq(users.id, userId))
    .limit(1);

  return result[0];
}

export const getTeamContextForUser = cache(async function getTeamContextForUser() {
  const user = await getUser();
  if (!user) return null;

  const result = await db
    .select({
      id: teams.id,
      name: teams.name,
      industryPreset: teams.industryPreset,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, user.id))
    .limit(1);

  return result[0] || null;
});

export const getTeamMemberCountForUser = cache(async function getTeamMemberCountForUser() {
  const team = await getTeamContextForUser();
  if (!team) return 0;

  const result = await db
    .select({ value: count() })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, team.id));

  return result[0]?.value || 0;
});

export async function getActivityLogs() {
  const team = await getTeamForUser();
  if (!team) {
    throw new Error('User not authenticated');
  }

  return await db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      source: activityLogs.source,
      detail: activityLogs.detail,
      timestamp: activityLogs.timestamp,
      ipAddress: activityLogs.ipAddress,
      userName: users.name,
      userPhone: users.phone,
    })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.userId, users.id))
    .where(eq(activityLogs.teamId, team.id))
    .orderBy(desc(activityLogs.timestamp))
    .limit(100);
}

export const getTeamForUser = cache(async function getTeamForUser() {
  const user = await getUser();
  if (!user) {
    return null;
  }

  const result = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, user.id),
    with: {
      team: {
        with: {
          teamMembers: {
            with: {
              user: {
                columns: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true
                }
              }
            }
          }
        }
      }
    }
  });

  return result?.team || null;
});

export const getTeamMembershipForUser = cache(async function getTeamMembershipForUser() {
  const user = await getUser();
  if (!user) {
    return null;
  }

  return db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, user.id),
  });
});

export const getTeamModulesForUser = cache(async function getTeamModulesForUser() {
  const team = await getTeamContextForUser();
  if (!team) {
    return [];
  }

  let modules = await db
    .select()
    .from(teamModules)
    .where(eq(teamModules.teamId, team.id));

  if (team.industryPreset && isCategoryPresetId(team.industryPreset)) {
    const missingDefaults = getDefaultModulesForIndustry(team.industryPreset).filter(
      (moduleId) => !modules.some((module) => module.moduleId === moduleId)
    );
    if (missingDefaults.length) {
      await db
        .insert(teamModules)
        .values(
          missingDefaults.map((moduleId) => ({
            teamId: team.id,
            moduleId,
            enabled: true,
          }))
        )
        .onConflictDoNothing();
      modules = await db
        .select()
        .from(teamModules)
        .where(eq(teamModules.teamId, team.id));
    }
  }

  return modules;
});

export const getEnabledModuleIdsForUser = cache(async function getEnabledModuleIdsForUser(): Promise<ModuleId[]> {
  const modules = await getTeamModulesForUser();
  return modules
    .filter((module) => module.enabled)
    .map((module) => module.moduleId as ModuleId);
});
