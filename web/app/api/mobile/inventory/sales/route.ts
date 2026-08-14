import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryItems, inventoryOrders } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { postInventoryDocumentInTransaction } from '@/lib/inventory/documents';

const saleSchema = z.object({
  itemId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  orderNo: z.string().trim().max(100).optional(),
  customerName: z.string().trim().max(160).optional(),
  totalAmountCents: z.number().int().min(0),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有登记销售的权限' }, { status: 403 });

  const parsed = saleSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '销售订单信息不正确' }, { status: 400 });

  const orderNo = parsed.data.orderNo || `SO-${Date.now()}`;
  try {
    const order = await db.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, parsed.data.itemId), eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
        .for('update');
      if (!item) throw new Error('商品不存在');
      await postInventoryDocumentInTransaction(tx, {
        teamId: identity.team.id,
        documentNo: `CK-${orderNo}`,
        referenceNo: orderNo,
        documentType: 'issue',
        businessType: 'sale',
        idempotencyKey: request.headers.get('idempotency-key') || `quick-sale:${orderNo}:${item.id}`,
        createdBy: identity.user.id,
        sourceType: 'quick_sale',
        sourceId: orderNo,
        counterpartyName: parsed.data.customerName,
        remark: parsed.data.note,
        lines: [{
          itemId: item.id,
          quantityDelta: -parsed.data.quantity,
          unit: item.unit,
          amountCents: parsed.data.totalAmountCents,
          unitPriceCents: Math.round(parsed.data.totalAmountCents / parsed.data.quantity),
          note: parsed.data.note,
        }],
      });
      const [created] = await tx
        .insert(inventoryOrders)
        .values({
          teamId: identity.team.id,
          itemId: item.id,
          orderNo,
          customerName: parsed.data.customerName,
          quantity: parsed.data.quantity,
          totalAmountCents: parsed.data.totalAmountCents,
          note: parsed.data.note,
          createdBy: identity.user.id,
        })
        .returning();
      await tx.insert(activityLogs).values(mobileAudit(identity, ActivityType.RECORD_SALE, `《${item.name}${item.variant ? `（${item.variant}）` : ''}》${parsed.data.quantity}${item.unit}；金额 ¥${(parsed.data.totalAmountCents / 100).toFixed(2)}；单号 ${orderNo}`));
      return created;
    });
    return Response.json({ order }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '登记销售失败' }, { status: 400 });
  }
}
