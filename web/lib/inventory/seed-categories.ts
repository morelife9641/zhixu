import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/drizzle';
import { inventoryCategories } from '@/lib/db/schema';
import { categoryPresets, CategoryPresetId, CategorySeed } from './category-presets';

// Used for workspaces that existed before category presets were introduced.
export async function seedTeamCategoriesIfEmpty(teamId: number, presetId: CategoryPresetId = 'retail') {
  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: inventoryCategories.id })
      .from(inventoryCategories)
      .where(eq(inventoryCategories.teamId, teamId))
      .limit(1);
    if (existing[0]) return;

    async function insertCategories(categories: CategorySeed[], parentId: number | null = null) {
      for (const [sortOrder, category] of categories.entries()) {
        const [created] = await tx
          .insert(inventoryCategories)
          .values({ teamId, parentId, name: category.name, code: category.code, source: 'preset', sortOrder })
          .returning({ id: inventoryCategories.id });
        if (!created) throw new Error('初始化货品分类失败');
        if (category.children?.length) await insertCategories(category.children, created.id);
      }
    }

    await insertCategories(categoryPresets[presetId].categories);
  });
}
