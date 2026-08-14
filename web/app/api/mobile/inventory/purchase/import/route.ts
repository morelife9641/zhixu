import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getInventoryRequestSource, getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryItems, inventoryMovements } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { postInventoryDocumentInTransaction } from '@/lib/inventory/documents';

const purchaseLineSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().max(100).default(''),
  variant: z.string().trim().max(100).default(''),
  quantity: z.number().int().positive(),
  unit: z.string().trim().min(1).max(20).default('件'),
  amountCents: z.number().int().min(0),
  sizeBreakdown: z.record(z.string(), z.number().int().positive()).default({}),
});

const purchaseImportSchema = z.object({
  receiptNo: z.string().trim().max(100).optional(),
  supplierName: z.string().trim().max(160).optional(),
  receiptDate: z.string().trim().max(30).optional(),
  totalAmountCents: z.number().int().min(0),
  shippingFeeCents: z.number().int().min(0).default(0),
  lines: z.array(purchaseLineSchema).min(1).max(100),
});

function describeLine(line: z.infer<typeof purchaseLineSchema>) {
  const productLabel = line.sku ? `${line.name}（货号 ${line.sku}）` : line.name;
  return line.variant ? `${productLabel}（规格 / 尺码 ${line.variant}）` : productLabel;
}

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有导入进货单的权限' }, { status: 403 });

  const parsed = purchaseImportSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '进货单信息不完整，请检查商品和数量' }, { status: 400 });

  const receiptNo = parsed.data.receiptNo || `PI-${Date.now()}`;
  try {
    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: inventoryMovements.id })
        .from(inventoryMovements)
        .where(and(eq(inventoryMovements.teamId, identity.team.id), eq(inventoryMovements.referenceNo, receiptNo)))
        .limit(1);
      if (existing[0]) throw new Error('该进货单号已经导入过，不能重复入库');

      const productIds = new Set<number>();
      const itemIdsByLine: number[] = [];
      for (const [lineIndex, line] of parsed.data.lines.entries()) {
        const productIdentity = line.sku
          ? eq(inventoryItems.sku, line.sku)
          : eq(inventoryItems.name, line.name);
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(and(
            eq(inventoryItems.teamId, identity.team.id),
            productIdentity,
            eq(inventoryItems.variant, line.variant),
            isNull(inventoryItems.archivedAt),
          ))
          .for('update');
        const inventoryItem = item ?? (await tx.insert(inventoryItems).values({
          teamId: identity.team.id,
          name: line.name,
          sku: line.sku || `OCR-${Date.now()}-${lineIndex + 1}-${randomUUID().slice(0, 8)}`,
          variant: line.variant,
          unit: line.unit,
          stock: 0,
          lowStockThreshold: 0,
          imageUrls: '[]',
        }).returning())[0];
        if (!inventoryItem) throw new Error('无法创建库存商品，请重试');

        const note = [
          'OCR 进货单导入',
          parsed.data.receiptDate ? `进货日期 ${parsed.data.receiptDate}` : '',
          parsed.data.supplierName ? `供应商 ${parsed.data.supplierName}` : '',
          describeLine(line),
          parsed.data.shippingFeeCents ? `运费 ¥${(parsed.data.shippingFeeCents / 100).toFixed(2)}` : '',
        ].filter(Boolean).join('；');

        await tx.update(inventoryItems).set({ name: line.name, updatedAt: new Date() }).where(eq(inventoryItems.id, inventoryItem.id));
        productIds.add(inventoryItem.id);
        itemIdsByLine.push(inventoryItem.id);
      }
      const inventoryLines = parsed.data.lines.map((line, lineIndex) => {
        const matchingItem = itemIdsByLine[lineIndex];
        if (!matchingItem) throw new Error('无法匹配进货单商品，请重试');
        return {
          itemId: matchingItem,
          quantityDelta: line.quantity,
          unit: line.unit,
          amountCents: line.amountCents,
          unitPriceCents: line.quantity ? Math.round(line.amountCents / line.quantity) : null,
          sourceLineId: String(lineIndex + 1),
          note: [
            'OCR 进货单导入',
            parsed.data.receiptDate ? `进货日期 ${parsed.data.receiptDate}` : '',
            parsed.data.supplierName ? `供应商 ${parsed.data.supplierName}` : '',
            describeLine(line),
          ].filter(Boolean).join('；'),
        };
      });
      await postInventoryDocumentInTransaction(tx, {
        teamId: identity.team.id,
        documentNo: `RK-${receiptNo}`,
        referenceNo: receiptNo,
        documentType: 'receipt',
        businessType: 'purchase',
        idempotencyKey: `ocr-purchase:${receiptNo}`,
        createdBy: identity.user.id,
        sourceType: 'ocr_purchase',
        sourceId: receiptNo,
        counterpartyName: parsed.data.supplierName,
        remark: parsed.data.shippingFeeCents ? `运费 ¥${(parsed.data.shippingFeeCents / 100).toFixed(2)}` : null,
        lines: inventoryLines,
      });
      const productNames = [...new Set(parsed.data.lines.map((line) => line.name))];
      const productSummary = productNames.slice(0, 5).map((name) => `《${name}》`).join('、');
      await tx.insert(activityLogs).values(mobileAudit(identity, ActivityType.OCR_IMPORT_INVENTORY, `进货单《${receiptNo}》；${productSummary}${productNames.length > 5 ? `等 ${productNames.length} 种商品` : ''}；共 ${parsed.data.lines.length} 项；金额 ¥${(parsed.data.totalAmountCents / 100).toFixed(2)}`, getInventoryRequestSource(request)));
      return { receiptNo, lineCount: parsed.data.lines.length, productCount: productIds.size };
    });
    return Response.json({ ...result, totalAmountCents: parsed.data.totalAmountCents, shippingFeeCents: parsed.data.shippingFeeCents }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '导入进货单失败' }, { status: 400 });
  }
}
