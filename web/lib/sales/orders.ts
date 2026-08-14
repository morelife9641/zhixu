import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db/drizzle';
import {
  activityLogs,
  ActivityType,
  crmCustomers,
  inventoryItems,
  salesOrderLines,
  salesOrders,
} from '@/lib/db/schema';
import { postInventoryDocumentInTransaction } from '@/lib/inventory/documents';

type SalesTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type CreateSalesOrderInput = {
  teamId: number;
  customerId: number;
  orderNo: string;
  businessDate: Date;
  remark?: string | null;
  createdBy: number;
  lines: Array<{ itemId: number; quantity: number; unitPriceCents: number }>;
};

export class SalesOrderError extends Error {}

export async function createSalesOrder(input: CreateSalesOrderInput) {
  return db.transaction(async (tx) => {
    const customer = await getCustomer(tx, input.teamId, input.customerId);
    if (!customer) throw new SalesOrderError('客户不存在或已归档');
    if (!input.orderNo.trim()) throw new SalesOrderError('销售单号不能为空');
    if (!input.lines.length) throw new SalesOrderError('销售单至少需要一个商品');

    const normalizedLines = input.lines.map((line) => ({
      ...line,
      quantity: Number(line.quantity),
      unitPriceCents: Number(line.unitPriceCents),
    }));
    if (normalizedLines.some((line) => !Number.isInteger(line.quantity) || line.quantity <= 0)) {
      throw new SalesOrderError('商品数量必须是正整数');
    }
    if (normalizedLines.some((line) => !Number.isInteger(line.unitPriceCents) || line.unitPriceCents < 0)) {
      throw new SalesOrderError('商品单价不能小于 0');
    }

    const itemIds = [...new Set(normalizedLines.map((line) => line.itemId))];
    if (itemIds.length !== normalizedLines.length) throw new SalesOrderError('同一商品请合并为一行');
    const items: Array<typeof inventoryItems.$inferSelect> = [];
    for (const itemId of itemIds) {
      const [item] = await tx.select().from(inventoryItems).where(and(
        eq(inventoryItems.id, itemId),
        eq(inventoryItems.teamId, input.teamId),
        isNull(inventoryItems.archivedAt),
      )).limit(1);
      if (!item) throw new SalesOrderError('销售单包含不存在或已删除的商品');
      items.push(item);
    }

    const totalAmountCents = normalizedLines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0
    );
    const [order] = await tx.insert(salesOrders).values({
      teamId: input.teamId,
      orderNo: input.orderNo.trim(),
      customerId: customer.id,
      status: 'draft',
      businessDate: input.businessDate,
      totalAmountCents,
      remark: input.remark || null,
      createdBy: input.createdBy,
    }).returning();
    if (!order) throw new SalesOrderError('无法创建销售单');

    await tx.insert(salesOrderLines).values(normalizedLines.map((line, index) => {
      const item = items.find((candidate) => candidate.id === line.itemId)!;
      return {
        teamId: input.teamId,
        salesOrderId: order.id,
        lineNo: index + 1,
        itemId: item.id,
        quantity: line.quantity,
        unit: item.unit,
        unitPriceCents: line.unitPriceCents,
        amountCents: line.quantity * line.unitPriceCents,
      };
    }));
    await tx.insert(activityLogs).values({
      teamId: input.teamId,
      userId: input.createdBy,
      action: ActivityType.CREATE_SALES_ORDER,
      source: 'web',
      detail: `《${input.orderNo}》· ${customer.name} · ${normalizedLines.length} 项 · ¥${(totalAmountCents / 100).toFixed(2)}`,
    });
    return order;
  });
}

export async function confirmSalesOrder(input: { teamId: number; orderId: number; confirmedBy: number }) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(salesOrders).where(and(
      eq(salesOrders.id, input.orderId),
      eq(salesOrders.teamId, input.teamId),
    )).for('update');
    if (!order) throw new SalesOrderError('销售单不存在');
    if (order.status === 'confirmed') return { order, deduplicated: true };
    if (order.status !== 'draft') throw new SalesOrderError('只有草稿销售单可以确认');

    const customer = await getCustomer(tx, input.teamId, order.customerId);
    if (!customer) throw new SalesOrderError('销售单客户不存在或已归档');
    const lines = await tx.select().from(salesOrderLines).where(eq(salesOrderLines.salesOrderId, order.id));
    if (!lines.length) throw new SalesOrderError('销售单没有商品明细');

    const inventoryResult = await postInventoryDocumentInTransaction(tx, {
      teamId: input.teamId,
      documentNo: `CK-${order.orderNo}`.slice(0, 100),
      referenceNo: order.orderNo,
      documentType: 'issue',
      businessType: 'sale',
      idempotencyKey: `sales-order:${order.id}`,
      createdBy: input.confirmedBy,
      businessDate: order.businessDate,
      sourceType: 'sales_order',
      sourceId: String(order.id),
      counterpartyName: customer.name,
      remark: order.remark,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        quantityDelta: -line.quantity,
        unit: line.unit,
        unitPriceCents: line.unitPriceCents,
        amountCents: line.amountCents,
        sourceLineId: String(line.id),
        note: `销售单 ${order.orderNo}`,
      })),
    });

    const now = new Date();
    const [confirmed] = await tx.update(salesOrders).set({
      status: 'confirmed',
      inventoryDocumentId: inventoryResult.document.id,
      confirmedBy: input.confirmedBy,
      confirmedAt: now,
      updatedAt: now,
    }).where(eq(salesOrders.id, order.id)).returning();
    await tx.insert(activityLogs).values({
      teamId: input.teamId,
      userId: input.confirmedBy,
      action: ActivityType.CONFIRM_SALES_ORDER,
      source: 'web',
      detail: `《${order.orderNo}》· ${customer.name} · ${lines.length} 项 · ¥${(order.totalAmountCents / 100).toFixed(2)}`,
    });
    return { order: confirmed, inventoryDocument: inventoryResult.document, deduplicated: false };
  });
}

async function getCustomer(tx: SalesTransaction, teamId: number, customerId: number) {
  const [customer] = await tx.select({ id: crmCustomers.id, name: crmCustomers.name })
    .from(crmCustomers)
    .where(and(eq(crmCustomers.id, customerId), eq(crmCustomers.teamId, teamId), isNull(crmCustomers.archivedAt)))
    .limit(1);
  return customer || null;
}
