import { eq } from 'drizzle-orm';
import { getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { inventoryItems } from '@/lib/db/schema';
import { inventoryImportSchema } from '@/lib/inventory/import-utils';

export async function POST(request: Request) {
  const [user, membership] = await Promise.all([getUser(), getTeamMembershipForUser()]);
  if (!user || !membership) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (membership.role !== 'owner' && membership.role !== 'warehouse_manager') {
    return Response.json({ error: '只有管理员或仓库管理员可以批量导入' }, { status: 403 });
  }
  const parsed = inventoryImportSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: 'CSV 内容格式不正确，请检查必填字段和库存数值' }, { status: 400 });

  const existingItems = await db
    .select({ sku: inventoryItems.sku, archivedAt: inventoryItems.archivedAt })
    .from(inventoryItems)
    .where(eq(inventoryItems.teamId, membership.teamId));
  const existingBySku = new Map(existingItems.map((item) => [item.sku, item]));
  const seenSkus = new Set<string>();
  const rows = parsed.data.items.map((item, index) => {
    if (seenSkus.has(item.sku)) return { index, status: 'invalid', message: '本次文件内 SKU 重复' };
    seenSkus.add(item.sku);
    const existing = existingBySku.get(item.sku);
    if (!existing) return { index, status: 'create', message: '新商品，将创建' };
    if (existing.archivedAt) return { index, status: 'restore', message: '曾被删除，将恢复' };
    return { index, status: 'skip', message: 'SKU 已存在，将跳过' };
  });
  return Response.json({ rows });
}
