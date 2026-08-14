import { eq } from 'drizzle-orm';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories, inventoryItems } from '@/lib/db/schema';
import { mobileAudit } from '@/lib/audit/mobile';
import { inventoryImportSchema, normalizeCategoryPath } from '@/lib/inventory/import-utils';
import { postInventoryDocumentInTransaction, type InventoryDocumentLineInput } from '@/lib/inventory/documents';

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (identity.role !== 'owner' && identity.role !== 'warehouse_manager') {
    return Response.json({ error: '只有管理员或仓库管理员可以批量导入' }, { status: 403 });
  }
  const parsed = inventoryImportSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '请检查商品名称、SKU 和库存数值' }, { status: 400 });

  const teamId = identity.team.id;
  const [categories, existingItems] = await Promise.all([
    db.select().from(inventoryCategories).where(eq(inventoryCategories.teamId, teamId)),
    db.select({ id: inventoryItems.id, sku: inventoryItems.sku, stock: inventoryItems.stock, archivedAt: inventoryItems.archivedAt }).from(inventoryItems).where(eq(inventoryItems.teamId, teamId)),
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
    return { ...item, categoryId: item.categoryPath ? categoryByPath.get(normalizeCategoryPath(item.categoryPath)) || null : null, existing: existingBySku.get(item.sku) };
  });
  if (errors.length) return Response.json({ error: '请先处理重复 SKU', errors }, { status: 400 });

  const referenceNo = `IMPORT-${Date.now()}`;
  let created = 0;
  let restored = 0;
  let skipped = 0;
  let createdCategories = 0;
  const importedNames: string[] = [];
  await db.transaction(async (tx) => {
    const documentLines: InventoryDocumentLineInput[] = [];
    async function findOrCreateCategory(path: string | undefined, matchedId: number | null) {
      if (!path) return null;
      if (matchedId) return matchedId;
      let parentId: number | null = null;
      const pathParts: string[] = [];
      for (const name of normalizeCategoryPath(path).split('/').filter(Boolean)) {
        pathParts.push(name);
        const normalized = pathParts.join('/');
        const existingId = categoryByPath.get(normalized);
        if (existingId) {
          parentId = existingId;
          continue;
        }
        const category: { id: number } | undefined = (await tx.insert(inventoryCategories).values({
          teamId, parentId, name, code: `import-${Date.now()}-${createdCategories + 1}`,
          source: 'custom', sortOrder: 999,
        }).returning({ id: inventoryCategories.id }))[0];
        if (!category) throw new Error('创建导入分类失败');
        createdCategories += 1;
        categoryByPath.set(normalized, category.id);
        parentId = category.id;
      }
      return parentId;
    }

    for (const item of items) {
      if (item.existing && !item.existing.archivedAt) {
        skipped += 1;
        continue;
      }
      const categoryId = await findOrCreateCategory(item.categoryPath, item.categoryId);
      if (item.existing?.archivedAt) {
        await tx.update(inventoryItems).set({ name: item.name, unit: item.unit, lowStockThreshold: item.lowStockThreshold, categoryId, archivedAt: null, updatedAt: new Date() }).where(eq(inventoryItems.id, item.existing.id));
        const quantityDelta = item.stock - item.existing.stock;
        if (quantityDelta !== 0) documentLines.push({ itemId: item.existing.id, quantityDelta, unit: item.unit, note: 'CSV 导入恢复商品并调整到文件库存' });
        restored += 1;
        importedNames.push(item.name);
        continue;
      }
      const [createdItem] = await tx.insert(inventoryItems).values({ name: item.name, sku: item.sku, unit: item.unit, stock: 0, lowStockThreshold: item.lowStockThreshold, categoryId, teamId, imageUrls: '[]' }).returning({ id: inventoryItems.id });
      if (createdItem && item.stock > 0) documentLines.push({ itemId: createdItem.id, quantityDelta: item.stock, unit: item.unit, note: 'CSV 批量导入初始库存' });
      if (createdItem) {
        created += 1;
        importedNames.push(item.name);
      }
    }
    if (documentLines.length) {
      await postInventoryDocumentInTransaction(tx, {
        teamId,
        documentNo: `TZ-${referenceNo}`,
        referenceNo,
        documentType: 'adjustment',
        businessType: 'opening_balance',
        idempotencyKey: `mobile-csv:${referenceNo}`,
        createdBy: identity.user.id,
        sourceType: 'csv_import',
        sourceId: referenceNo,
        remark: 'CSV 批量导入初始库存',
        lines: documentLines,
      });
    }
    const names = importedNames.slice(0, 5).map((name) => `《${name}》`).join('、');
    const nameSummary = names
      ? `${names}${importedNames.length > 5 ? `等 ${importedNames.length} 种商品` : ''}`
      : '本次没有新增商品';
    await tx.insert(activityLogs).values(mobileAudit(identity, ActivityType.IMPORT_INVENTORY, `${nameSummary}；新建 ${created}、恢复 ${restored}、跳过 ${skipped}`));
  });
  return Response.json({ created, restored, skipped, createdCategories });
}
