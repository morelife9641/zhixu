import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories, inventoryItems } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { inventoryItemAuditLabel } from '@/lib/inventory/presentation';

const imageUrlSchema = z.string().trim().max(500).refine(
  (value) => value.startsWith('/uploads/') || /^https?:\/\//.test(value),
  '图片地址不正确'
);

const productSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(100),
  variant: z.string().trim().max(100).default(''),
  unit: z.string().trim().min(1).max(20),
  lowStockThreshold: z.number().int().min(0),
  categoryId: z.number().int().positive().nullable(),
  description: z.string().trim().max(500).nullable(),
  imageUrls: z.array(imageUrlSchema).max(5),
});

async function getItemId(context: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await context.params;
  const id = Number(itemId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function unauthorized() {
  return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
}

export async function PATCH(request: Request, context: { params: Promise<{ itemId: string }> }) {
  const identity = await getMobileIdentity(request);
  const itemId = await getItemId(context);
  if (!identity) return unauthorized();
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有编辑商品的权限' }, { status: 403 });
  if (!itemId) return Response.json({ error: '商品编号不正确' }, { status: 400 });

  const parsed = productSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '商品信息不完整' }, { status: 400 });
  if (parsed.data.categoryId) {
    const category = await db
      .select({ id: inventoryCategories.id })
      .from(inventoryCategories)
      .where(and(eq(inventoryCategories.id, parsed.data.categoryId), eq(inventoryCategories.teamId, identity.team.id)))
      .limit(1);
    if (!category[0]) return Response.json({ error: '选择的商品分类不存在' }, { status: 400 });
  }

  try {
    const [item] = await db
      .update(inventoryItems)
      .set({ ...parsed.data, imageUrls: JSON.stringify(parsed.data.imageUrls), updatedAt: new Date() })
      .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
      .returning();
    if (!item) return Response.json({ error: '商品不存在或已删除' }, { status: 404 });
    await db.insert(activityLogs).values(mobileAudit(identity, ActivityType.UPDATE_INVENTORY_ITEM, inventoryItemAuditLabel(item)));
    return Response.json({ item });
  } catch {
    return Response.json({ error: '该商品编码和规格组合已存在' }, { status: 409 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ itemId: string }> }) {
  const identity = await getMobileIdentity(request);
  const itemId = await getItemId(context);
  if (!identity) return unauthorized();
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有删除商品的权限' }, { status: 403 });
  if (!itemId) return Response.json({ error: '商品编号不正确' }, { status: 400 });

  const [item] = await db
    .update(inventoryItems)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
    .returning({ id: inventoryItems.id, name: inventoryItems.name, sku: inventoryItems.sku, variant: inventoryItems.variant });
  if (!item) return Response.json({ error: '商品不存在或已删除' }, { status: 404 });
  await db.insert(activityLogs).values(mobileAudit(identity, ActivityType.DELETE_INVENTORY_ITEM, inventoryItemAuditLabel(item)));
  return Response.json({ archived: true });
}
