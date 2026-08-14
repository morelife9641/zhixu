import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryItems, inventoryOrders } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { postInventoryDocumentInTransaction, type InventoryDocumentLineInput } from '@/lib/inventory/documents';

const saleLineSchema = z.object({
  itemId: z.number().int().positive(),
  sku: z.string().trim().min(1).max(100),
  quantity: z.number().int().positive(),
  unit: z.string().trim().min(1).max(20).default('件'),
  amountCents: z.number().int().min(0),
  sizeBreakdown: z.record(z.string(), z.number().int().positive()).default({}),
});

const saleImportSchema = z.object({
  orderNo: z.string().trim().max(100).optional(),
  customerName: z.string().trim().max(160).optional(),
  orderDate: z.string().trim().max(30).optional(),
  totalAmountCents: z.number().int().min(0),
  shippingFeeCents: z.number().int().min(0).default(0),
  lines: z.array(saleLineSchema).min(1).max(100),
});

function describeLine(line: z.infer<typeof saleLineSchema>) {
  const sizes = Object.entries(line.sizeBreakdown)
    .map(([size, quantity]) => `${size}×${quantity}`)
    .join('，');
  return sizes ? `${line.sku}（${sizes}）` : line.sku;
}

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有导入销售单的权限' }, { status: 403 });

  const parsed = saleImportSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '销售单信息不完整，请检查商品和数量' }, { status: 400 });

  const orderNo = parsed.data.orderNo || `SO-${Date.now()}`;
  const groupedLines = new Map<number, z.infer<typeof saleLineSchema>[]>();
  for (const line of parsed.data.lines) {
    const lines = groupedLines.get(line.itemId) ?? [];
    lines.push(line);
    groupedLines.set(line.itemId, lines);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: inventoryOrders.id })
        .from(inventoryOrders)
        .where(and(eq(inventoryOrders.teamId, identity.team.id), eq(inventoryOrders.orderNo, orderNo)))
        .limit(1);
      if (existing[0]) throw new Error('该单号已经导入过，不能重复扣减库存');

      const grouped = [...groupedLines.entries()].sort(([left], [right]) => left - right);
      const orderRows: Array<typeof inventoryOrders.$inferInsert> = [];
      const inventoryLines: InventoryDocumentLineInput[] = [];

      for (const [itemId, lines] of grouped) {
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
          .for('update');
        if (!item) throw new Error('有商品不存在或不属于当前企业，请重新匹配');

        const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
        const amountCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
        const lineNote = [
          'OCR 销售单导入',
          parsed.data.orderDate ? `单据日期 ${parsed.data.orderDate}` : '',
          ...lines.map(describeLine),
          parsed.data.shippingFeeCents ? `运费 ¥${(parsed.data.shippingFeeCents / 100).toFixed(2)}` : '',
        ].filter(Boolean).join('；');

        inventoryLines.push({
          itemId: item.id,
          quantityDelta: -quantity,
          unit: item.unit,
          amountCents,
          unitPriceCents: quantity ? Math.round(amountCents / quantity) : null,
          note: lineNote,
        });
        orderRows.push({
          teamId: identity.team.id,
          itemId: item.id,
          orderNo,
          customerName: parsed.data.customerName,
          quantity,
          totalAmountCents: amountCents,
          note: lineNote,
          createdBy: identity.user.id,
        });
      }

      await postInventoryDocumentInTransaction(tx, {
        teamId: identity.team.id,
        documentNo: `CK-${orderNo}`,
        referenceNo: orderNo,
        documentType: 'issue',
        businessType: 'sale',
        idempotencyKey: `ocr-sale:${orderNo}`,
        createdBy: identity.user.id,
        sourceType: 'ocr_sale',
        sourceId: orderNo,
        counterpartyName: parsed.data.customerName,
        remark: parsed.data.shippingFeeCents ? `运费 ¥${(parsed.data.shippingFeeCents / 100).toFixed(2)}` : null,
        lines: inventoryLines,
      });
      await tx.insert(inventoryOrders).values(orderRows);
      const productNames = orderRows.slice(0, 5).map((row) => {
        const line = parsed.data.lines.find((candidate) => candidate.itemId === row.itemId);
        return line?.sku || `商品 ${row.itemId}`;
      });
      await tx.insert(activityLogs).values(mobileAudit(
        identity,
        ActivityType.RECORD_SALE,
        `识别销售单《${orderNo}》；${productNames.join('、')}${orderRows.length > 5 ? `等 ${orderRows.length} 种商品` : ''}；共 ${parsed.data.lines.length} 项；金额 ¥${(parsed.data.totalAmountCents / 100).toFixed(2)}`,
      ));
      return { orderNo, lineCount: parsed.data.lines.length, productCount: orderRows.length };
    });
    return Response.json({ ...result, totalAmountCents: parsed.data.totalAmountCents, shippingFeeCents: parsed.data.shippingFeeCents }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '导入销售单失败' }, { status: 400 });
  }
}
