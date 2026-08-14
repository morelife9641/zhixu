import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories, inventoryItems } from '@/lib/db/schema';
import { mobileAudit } from '@/lib/audit/mobile';

const updateSchema = z.object({ name: z.string().trim().min(1).max(100) });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ categoryId: string }> }
) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (identity.role !== 'owner' && identity.role !== 'warehouse_manager') {
    return Response.json({ error: '你没有管理分类的权限' }, { status: 403 });
  }

  const { categoryId } = await context.params;
  const id = Number(categoryId);
  const parsed = updateSchema.safeParse(await request.json());
  if (!Number.isInteger(id) || !parsed.success) return Response.json({ error: '分类信息不正确' }, { status: 400 });

  const [category] = await db
    .update(inventoryCategories)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(and(eq(inventoryCategories.id, id), eq(inventoryCategories.teamId, identity.team.id)))
    .returning();
  if (!category) return Response.json({ error: '分类不存在' }, { status: 404 });
  await db.insert(activityLogs).values(mobileAudit(identity, ActivityType.UPDATE_INVENTORY_CATEGORY, `《${category.name}》`));
  return Response.json({ category });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ categoryId: string }> }
) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (identity.role !== 'owner' && identity.role !== 'warehouse_manager') {
    return Response.json({ error: '你没有管理分类的权限' }, { status: 403 });
  }

  const { categoryId } = await context.params;
  const id = Number(categoryId);
  if (!Number.isInteger(id)) return Response.json({ error: '分类信息不正确' }, { status: 400 });

  const [category] = await db
    .select({ id: inventoryCategories.id, name: inventoryCategories.name })
    .from(inventoryCategories)
    .where(and(eq(inventoryCategories.id, id), eq(inventoryCategories.teamId, identity.team.id), eq(inventoryCategories.isActive, true)))
    .limit(1);
  if (!category) return Response.json({ error: '分类不存在' }, { status: 404 });

  const children = await db
    .select({ id: inventoryCategories.id })
    .from(inventoryCategories)
    .where(and(eq(inventoryCategories.parentId, id), eq(inventoryCategories.teamId, identity.team.id), eq(inventoryCategories.isActive, true)))
    .limit(1);
  if (children.length) return Response.json({ error: '该分类还有下级分类，请先删除或调整下级分类' }, { status: 409 });

  await db.transaction(async (tx) => {
    await tx
      .update(inventoryItems)
      .set({ categoryId: null, updatedAt: new Date() })
      .where(and(eq(inventoryItems.teamId, identity.team.id), eq(inventoryItems.categoryId, id)));
    await tx
      .update(inventoryCategories)
      .set({ isActive: false, updatedAt: new Date() })
      .where(and(eq(inventoryCategories.id, id), eq(inventoryCategories.teamId, identity.team.id)));
    await tx.insert(activityLogs).values(mobileAudit(identity, ActivityType.DELETE_INVENTORY_CATEGORY, `《${category.name}》`));
  });

  return Response.json({ deleted: true, categoryId: id });
}
