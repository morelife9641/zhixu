import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileUser } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories, teamMembers, teamModules, teams } from '@/lib/db/schema';
import { categoryPresets, isCategoryPresetId } from '@/lib/inventory/category-presets';
import { getDefaultModulesForIndustry } from '@/lib/teams/industry';

const workspaceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  industryPreset: z.string().refine(isCategoryPresetId, '请选择有效的行业分类'),
});

export async function POST(request: Request) {
  const user = await getMobileUser(request);
  if (!user) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  const parsed = workspaceSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '请输入 2 到 100 个字的企业名称' }, { status: 400 });

  const existingMembership = await db
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(eq(teamMembers.userId, user.id))
    .limit(1);
  if (existingMembership.length > 0) {
    return Response.json({ error: '你已经加入企业，暂时不能重复创建' }, { status: 409 });
  }

  const team = await db.transaction(async (tx) => {
    const [createdTeam] = await tx
      .insert(teams)
      .values({ name: parsed.data.name, industryPreset: parsed.data.industryPreset })
      .returning();
    if (!createdTeam) throw new Error('创建企业失败');

    async function insertCategories(
      categories: (typeof categoryPresets)[keyof typeof categoryPresets]['categories'],
      parentId: number | null = null
    ) {
      for (const [sortOrder, category] of categories.entries()) {
        const [createdCategory] = await tx
          .insert(inventoryCategories)
          .values({
            teamId: createdTeam.id,
            parentId,
            name: category.name,
            code: category.code,
            source: 'preset',
            sortOrder,
          })
          .returning({ id: inventoryCategories.id });
        if (!createdCategory) throw new Error('初始化货品分类失败');
        if (category.children?.length) await insertCategories(category.children, createdCategory.id);
      }
    }

    await insertCategories(categoryPresets[parsed.data.industryPreset].categories);
    await tx.insert(teamMembers).values({ userId: user.id, teamId: createdTeam.id, role: 'owner' });
    await tx.insert(teamModules).values(
      getDefaultModulesForIndustry(parsed.data.industryPreset).map((moduleId) => ({
        teamId: createdTeam.id,
        moduleId,
        enabled: true,
      }))
    );
    await tx.insert(activityLogs).values([
      { teamId: createdTeam.id, userId: user.id, action: ActivityType.CREATE_TEAM },
      { teamId: createdTeam.id, userId: user.id, action: ActivityType.SIGN_UP },
    ]);
    return createdTeam;
  });

  return Response.json({ team }, { status: 201 });
}
