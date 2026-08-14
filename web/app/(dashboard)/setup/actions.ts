'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db/drizzle';
import {
  activityLogs,
  ActivityType,
  teamMembers,
  teamModules,
  teams,
} from '@/lib/db/schema';
import { getTeamForUser, getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { isCategoryPresetId } from '@/lib/inventory/category-presets';
import { seedTeamCategoriesIfEmpty } from '@/lib/inventory/seed-categories';
import { getDefaultModulesForIndustry } from '@/lib/teams/industry';

const setupSchema = z.object({
  name: z.string().trim().min(2, '请输入至少 2 个字的企业名称').max(100),
  industryPreset: z.string().refine(isCategoryPresetId, '请选择企业行业'),
});

export type SetupState = { error?: string };

export async function completeTeamSetup(
  _state: SetupState,
  formData: FormData
): Promise<SetupState> {
  const parsed = setupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || '企业信息不完整' };
  }

  const [user, currentTeam, membership] = await Promise.all([
    getUser(),
    getTeamForUser(),
    getTeamMembershipForUser(),
  ]);
  if (!user) return { error: '登录已过期，请重新登录' };
  if (currentTeam && membership?.role !== 'owner') {
    return { error: '只有企业所有者可以完成企业初始化' };
  }

  const industryPreset = parsed.data.industryPreset;
  const teamId = await db.transaction(async (tx) => {
    let targetTeamId = currentTeam?.id;
    if (currentTeam) {
      await tx
        .update(teams)
        .set({
          name: parsed.data.name,
          industryPreset,
          updatedAt: new Date(),
        })
        .where(eq(teams.id, currentTeam.id));
    } else {
      const [createdTeam] = await tx
        .insert(teams)
        .values({ name: parsed.data.name, industryPreset })
        .returning();
      if (!createdTeam) throw new Error('创建企业失败');
      targetTeamId = createdTeam.id;
      await tx.insert(teamMembers).values({
        teamId: createdTeam.id,
        userId: user.id,
        role: 'owner',
      });
    }
    if (!targetTeamId) throw new Error('保存企业信息失败');

    for (const moduleId of getDefaultModulesForIndustry(industryPreset)) {
      await tx
        .insert(teamModules)
        .values({ teamId: targetTeamId, moduleId, enabled: true })
        .onConflictDoUpdate({
          target: [teamModules.teamId, teamModules.moduleId],
          set: { enabled: true, updatedAt: new Date() },
        });
    }

    await tx.insert(activityLogs).values({
      teamId: targetTeamId,
      userId: user.id,
      action: currentTeam ? ActivityType.UPDATE_TEAM_PROFILE : ActivityType.CREATE_TEAM,
      source: 'web',
      detail: `${parsed.data.name} · ${industryPreset}`,
    });
    return targetTeamId;
  });

  await seedTeamCategoriesIfEmpty(teamId, industryPreset);
  revalidatePath('/dashboard', 'layout');
  redirect('/dashboard/workbench');
}
