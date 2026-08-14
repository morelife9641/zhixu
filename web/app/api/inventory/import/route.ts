import { eq } from 'drizzle-orm';
import { getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { inventoryCategories, inventoryItems } from '@/lib/db/schema';
import { inventoryImportSchema, normalizeCategoryPath } from '@/lib/inventory/import-utils';
import { postInventoryDocumentInTransaction, type InventoryDocumentLineInput } from '@/lib/inventory/documents';

export async function POST(request: Request) {
  const [user, membership] = await Promise.all([getUser(), getTeamMembershipForUser()]);
  if (!user || !membership) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (membership.role !== 'owner' && membership.role !== 'warehouse_manager') {
    return Response.json({ error: '只有管理员或仓库管理员可以批量导入' }, { status: 403 });
  }

  const parsed = inventoryImportSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '导入数据格式不正确，请检查必填字段和库存数值' }, { status: 400 });

  const [categories, existingItems] = await Promise.all([
    db.select().from(inventoryCategories).where(eq(inventoryCategories.teamId, membership.teamId)),
    db.select({ id: inventoryItems.id, sku: inventoryItems.sku, stock: inventoryItems.stock, archivedAt: inventoryItems.archivedAt }).from(inventoryItems).where(eq(inventoryItems.teamId, membership.teamId)),
  ]);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const categoryByPath = new Map(categories.map((category) => {
    const names = [category.name];
    let parent = category.parentId ? categoryById.get(category.parentId) : null;
    while (parent) {
      names.unshift(parent.name);
      parent = parent.parentId ? categoryById.get(parent.parentId) : null;
    }
    return [normalizeCategoryPath(names.join('/')), category.id];
  }));

  const existingBySku = new Map(existingItems.map((item) => [item.sku, item]));
  const incomingSkus = new Set<string>();
  const errors: string[] = [];
  const items = parsed.data.items.map((item, index) => {
    if (incomingSkus.has(item.sku)) errors.push(`第 ${index + 1} 行 SKU ${item.sku} 在本次导入中重复`);
    incomingSkus.add(item.sku);
    const categoryId = item.categoryPath ? categoryByPath.get(normalizeCategoryPath(item.categoryPath)) || null : null;
    return { ...item, categoryId, existing: existingBySku.get(item.sku) };
  });
  if (errors.length) return Response.json({ error: '请先处理预览中的重复 SKU', errors }, { status: 400 });

  const importReference = `IMPORT-${Date.now()}`;
  let createdCount = 0;
  let restored = 0;
  let skipped = 0;
  await db.transaction(async (tx) => {
    const documentLines: InventoryDocumentLineInput[] = [];
    for (const item of items) {
      if (item.existing && !item.existing.archivedAt) {
        skipped += 1;
        continue;
      }
      if (item.existing?.archivedAt) {
        await tx.update(inventoryItems).set({
          name: item.name,
          unit: item.unit,
          lowStockThreshold: item.lowStockThreshold,
          categoryId: item.categoryId,
          archivedAt: null,
          updatedAt: new Date(),
        }).where(eq(inventoryItems.id, item.existing.id));
        const quantityDelta = item.stock - item.existing.stock;
        if (quantityDelta !== 0) documentLines.push({ itemId: item.existing.id, quantityDelta, unit: item.unit, note: 'CSV 导入恢复商品并调整到文件库存' });
        restored += 1;
        continue;
      }
      const [createdItem] = await tx
        .insert(inventoryItems)
        .values({ name: item.name, sku: item.sku, unit: item.unit, stock: 0, lowStockThreshold: item.lowStockThreshold, categoryId: item.categoryId, teamId: membership.teamId, imageUrls: '[]' })
        .returning({ id: inventoryItems.id });
      if (createdItem && item.stock > 0) documentLines.push({ itemId: createdItem.id, quantityDelta: item.stock, unit: item.unit, note: 'CSV 批量导入初始库存' });
      if (createdItem) createdCount += 1;
    }
    if (documentLines.length) {
      await postInventoryDocumentInTransaction(tx, {
        teamId: membership.teamId,
        documentNo: `TZ-${importReference}`,
        referenceNo: importReference,
        documentType: 'adjustment',
        businessType: 'opening_balance',
        idempotencyKey: `web-csv:${importReference}`,
        createdBy: user.id,
        sourceType: 'csv_import',
        sourceId: importReference,
        remark: 'CSV 批量导入初始库存',
        lines: documentLines,
      });
    }
  });

  const unmatchedCategories = items.filter((item) => item.categoryPath && !item.categoryId).length;
  return Response.json({ created: createdCount, restored, skipped, unmatchedCategories });
}
