'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/db/drizzle';
import { teamModules } from '@/lib/db/schema';
import { getTeamForUser, getTeamMembershipForUser } from '@/lib/db/queries';
import { isModuleId } from '@/lib/modules/registry';

const moduleActionSchema = z.object({
  moduleId: z.string().refine(isModuleId, '未知模块。'),
  enabled: z.enum(['true', 'false']),
});

export async function setModuleEnabled(formData: FormData) {
  const parsed = moduleActionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || '模块配置无效。');
  }

  const [team, membership] = await Promise.all([
    getTeamForUser(),
    getTeamMembershipForUser(),
  ]);

  if (!team || !membership || membership.role !== 'owner') {
    throw new Error('只有团队所有者可以配置模块。');
  }

  const enabled = parsed.data.enabled === 'true';
  const existing = await db
    .select({ id: teamModules.id })
    .from(teamModules)
    .where(
      and(
        eq(teamModules.teamId, team.id),
        eq(teamModules.moduleId, parsed.data.moduleId)
      )
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(teamModules)
      .set({ enabled, updatedAt: new Date() })
      .where(eq(teamModules.id, existing[0].id));
  } else {
    await db.insert(teamModules).values({
      teamId: team.id,
      moduleId: parsed.data.moduleId,
      enabled,
    });
  }

  revalidatePath('/dashboard', 'layout');
  revalidatePath('/dashboard/modules');
  redirect('/dashboard/modules');
}
