import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db/drizzle';
import {
  inventoryDocumentLines,
  inventoryDocuments,
  inventoryItems,
  inventoryMovements,
  salesOrders,
  stockBalances,
  stockLedgerEntries,
  warehouses,
} from '@/lib/db/schema';

type InventoryTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type InventoryDocumentType = 'receipt' | 'issue' | 'adjustment';

export type InventoryDocumentLineInput = {
  itemId: number;
  quantityDelta: number;
  warehouseId?: number;
  unit?: string;
  unitPriceCents?: number | null;
  amountCents?: number | null;
  sourceLineId?: string | null;
  reversalOfEntryId?: number | null;
  note?: string | null;
};

export type PostInventoryDocumentInput = {
  teamId: number;
  documentNo: string;
  referenceNo?: string | null;
  documentType: InventoryDocumentType;
  businessType: string;
  idempotencyKey: string;
  lines: InventoryDocumentLineInput[];
  createdBy?: number | null;
  businessDate?: Date;
  sourceType?: string | null;
  sourceId?: string | null;
  counterpartyName?: string | null;
  remark?: string | null;
};

export class InventoryDocumentError extends Error {}

export async function postInventoryDocument(input: PostInventoryDocumentInput) {
  return db.transaction((tx) => postInventoryDocumentInTransaction(tx, input));
}

export async function postInventoryDocumentInTransaction(
  tx: InventoryTransaction,
  input: PostInventoryDocumentInput
) {
  validateInput(input);

  const [existingDocument] = await tx
    .select()
    .from(inventoryDocuments)
    .where(and(
      eq(inventoryDocuments.teamId, input.teamId),
      eq(inventoryDocuments.idempotencyKey, input.idempotencyKey)
    ))
    .limit(1);

  if (existingDocument) {
    return { document: existingDocument, deduplicated: true };
  }

  const defaultWarehouse = await ensureDefaultWarehouse(tx, input.teamId);
  const now = new Date();
  const [document] = await tx
    .insert(inventoryDocuments)
    .values({
      teamId: input.teamId,
      documentNo: input.documentNo,
      documentType: input.documentType,
      businessType: input.businessType,
      docStatus: 'confirmed',
      businessDate: input.businessDate ?? now,
      sourceType: input.sourceType || null,
      sourceId: input.sourceId || null,
      counterpartyName: input.counterpartyName || null,
      remark: input.remark || null,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.createdBy || null,
      confirmedBy: input.createdBy || null,
      confirmedAt: now,
    })
    .onConflictDoNothing({
      target: [inventoryDocuments.teamId, inventoryDocuments.idempotencyKey],
    })
    .returning();

  if (!document) {
    const [concurrentDocument] = await tx
      .select()
      .from(inventoryDocuments)
      .where(and(
        eq(inventoryDocuments.teamId, input.teamId),
        eq(inventoryDocuments.idempotencyKey, input.idempotencyKey)
      ))
      .limit(1);
    if (concurrentDocument) {
      return { document: concurrentDocument, deduplicated: true };
    }
    throw new InventoryDocumentError('无法创建库存单据');
  }

  for (const [index, line] of input.lines.entries()) {
    const warehouseId = line.warehouseId ?? defaultWarehouse.id;
    await assertWarehouseBelongsToTeam(tx, input.teamId, warehouseId);

    const [item] = await tx
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.id, line.itemId), eq(inventoryItems.teamId, input.teamId)))
      .for('update');
    if (!item || item.archivedAt) throw new InventoryDocumentError('有商品不存在或已删除');

    const currentBalance = await getOrCreateBalance(
      tx,
      input.teamId,
      item.id,
      warehouseId,
      item.stock
    );
    const balanceAfter = currentBalance.quantity + line.quantityDelta;
    if (balanceAfter < 0) {
      const variant = item.variant ? `（${item.variant}）` : '';
      throw new InventoryDocumentError(
        `${item.name}${variant}库存不足，当前仅剩 ${currentBalance.quantity}${item.unit}`
      );
    }

    const [documentLine] = await tx
      .insert(inventoryDocumentLines)
      .values({
        teamId: input.teamId,
        documentId: document.id,
        lineNo: index + 1,
        itemId: item.id,
        fromWarehouseId: line.quantityDelta < 0 ? warehouseId : null,
        toWarehouseId: line.quantityDelta > 0 ? warehouseId : null,
        quantity: Math.abs(line.quantityDelta),
        quantityDelta: line.quantityDelta,
        unit: line.unit || item.unit,
        unitPriceCents: line.unitPriceCents ?? null,
        amountCents: line.amountCents ?? null,
        sourceLineId: line.sourceLineId || null,
      })
      .returning();
    if (!documentLine) throw new InventoryDocumentError('无法创建库存单据明细');

    await tx
      .update(stockBalances)
      .set({ quantity: balanceAfter, updatedAt: now })
      .where(eq(stockBalances.id, currentBalance.id));

    await tx.insert(stockLedgerEntries).values({
      teamId: input.teamId,
      itemId: item.id,
      warehouseId,
      documentId: document.id,
      documentLineId: documentLine.id,
      quantityDelta: line.quantityDelta,
      balanceAfter,
      occurredAt: input.businessDate ?? now,
      createdBy: input.createdBy || null,
      reversalOfEntryId: line.reversalOfEntryId || null,
    });

    // Keep the original MVP tables synchronized while Web and mini-program screens
    // are migrated to the document/ledger model.
    await tx
      .update(inventoryItems)
      .set({ stock: item.stock + line.quantityDelta, updatedAt: now })
      .where(eq(inventoryItems.id, item.id));
    await tx.insert(inventoryMovements).values({
      teamId: input.teamId,
      itemId: item.id,
      direction: line.quantityDelta > 0 ? 'in' : 'out',
      quantity: Math.abs(line.quantityDelta),
      referenceNo: input.referenceNo || input.documentNo,
      note: line.note || input.remark || null,
      warehouseId,
      documentId: document.id,
      documentLineId: documentLine.id,
      createdBy: input.createdBy || null,
      createdAt: input.businessDate ?? now,
    });
  }

  return { document, deduplicated: false };
}

export async function cancelInventoryDocument(input: {
  teamId: number;
  documentId: number;
  cancelledBy: number;
  remark?: string | null;
}) {
  return db.transaction(async (tx) => {
    const [document] = await tx
      .select()
      .from(inventoryDocuments)
      .where(and(
        eq(inventoryDocuments.id, input.documentId),
        eq(inventoryDocuments.teamId, input.teamId)
      ))
      .for('update');
    if (!document) throw new InventoryDocumentError('库存单据不存在');
    if (document.docStatus === 'cancelled') {
      return { document, deduplicated: true };
    }
    if (document.docStatus !== 'confirmed') {
      throw new InventoryDocumentError('只有已确认的库存单据可以取消');
    }

    const lines = await tx
      .select({
        line: inventoryDocumentLines,
        ledgerId: stockLedgerEntries.id,
        warehouseId: stockLedgerEntries.warehouseId,
      })
      .from(inventoryDocumentLines)
      .innerJoin(
        stockLedgerEntries,
        eq(stockLedgerEntries.documentLineId, inventoryDocumentLines.id)
      )
      .where(eq(inventoryDocumentLines.documentId, document.id));
    if (!lines.length) throw new InventoryDocumentError('库存单据没有可撤销的台账');

    const reversalDeltas = lines.map(({ line }) => -line.quantityDelta);
    const reversalType: InventoryDocumentType = reversalDeltas.every((quantity) => quantity > 0)
      ? 'receipt'
      : reversalDeltas.every((quantity) => quantity < 0)
        ? 'issue'
        : 'adjustment';
    const reversal = await postInventoryDocumentInTransaction(tx, {
      teamId: input.teamId,
      documentNo: `CX-${document.documentNo}`.slice(0, 100),
      referenceNo: document.documentNo,
      documentType: reversalType,
      businessType: 'reversal',
      idempotencyKey: `cancel:${document.id}`,
      createdBy: input.cancelledBy,
      sourceType: 'inventory_document',
      sourceId: String(document.id),
      remark: input.remark || `取消库存单据 ${document.documentNo}`,
      lines: lines.map(({ line, ledgerId, warehouseId }) => ({
        itemId: line.itemId,
        warehouseId,
        quantityDelta: -line.quantityDelta,
        unit: line.unit,
        unitPriceCents: line.unitPriceCents,
        amountCents: line.amountCents,
        sourceLineId: String(line.id),
        reversalOfEntryId: ledgerId,
        note: `撤销 ${document.documentNo}`,
      })),
    });

    const now = new Date();
    const [cancelled] = await tx
      .update(inventoryDocuments)
      .set({
        docStatus: 'cancelled',
        cancelledBy: input.cancelledBy,
        cancelledAt: now,
      })
      .where(eq(inventoryDocuments.id, document.id))
      .returning();
    if (!cancelled) throw new InventoryDocumentError('取消库存单据失败');

    await tx
      .update(salesOrders)
      .set({ status: 'cancelled', updatedAt: now })
      .where(and(
        eq(salesOrders.teamId, input.teamId),
        eq(salesOrders.inventoryDocumentId, document.id)
      ));

    return { document: cancelled, reversal: reversal.document, deduplicated: false };
  });
}

async function ensureDefaultWarehouse(tx: InventoryTransaction, teamId: number) {
  const [existing] = await tx
    .select()
    .from(warehouses)
    .where(and(eq(warehouses.teamId, teamId), eq(warehouses.isDefault, true)))
    .limit(1);
  if (existing) return existing;

  await tx
    .insert(warehouses)
    .values({ teamId, name: '默认仓库', code: 'DEFAULT', isDefault: true })
    .onConflictDoNothing({ target: [warehouses.teamId, warehouses.code] });

  const [warehouse] = await tx
    .select()
    .from(warehouses)
    .where(and(eq(warehouses.teamId, teamId), eq(warehouses.code, 'DEFAULT')))
    .limit(1);
  if (!warehouse) throw new InventoryDocumentError('无法初始化默认仓库');
  return warehouse;
}

async function assertWarehouseBelongsToTeam(
  tx: InventoryTransaction,
  teamId: number,
  warehouseId: number
) {
  const [warehouse] = await tx
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(and(
      eq(warehouses.id, warehouseId),
      eq(warehouses.teamId, teamId),
      eq(warehouses.isActive, true)
    ))
    .limit(1);
  if (!warehouse) throw new InventoryDocumentError('选择的仓库不存在或已停用');
}

async function getOrCreateBalance(
  tx: InventoryTransaction,
  teamId: number,
  itemId: number,
  warehouseId: number,
  legacyStock: number
) {
  const balances = await tx
    .select()
    .from(stockBalances)
    .where(and(eq(stockBalances.teamId, teamId), eq(stockBalances.itemId, itemId)))
    .for('update');
  const existing = balances.find((balance) => balance.warehouseId === warehouseId);
  if (existing) return existing;

  await tx
    .insert(stockBalances)
    .values({
      teamId,
      itemId,
      warehouseId,
      quantity: balances.length === 0 ? legacyStock : 0,
    })
    .onConflictDoNothing({ target: [stockBalances.teamId, stockBalances.itemId, stockBalances.warehouseId] });

  const [created] = await tx
    .select()
    .from(stockBalances)
    .where(and(
      eq(stockBalances.teamId, teamId),
      eq(stockBalances.itemId, itemId),
      eq(stockBalances.warehouseId, warehouseId)
    ))
    .for('update');
  if (!created) throw new InventoryDocumentError('无法初始化商品库存余额');
  return created;
}

function validateInput(input: PostInventoryDocumentInput) {
  if (!input.lines.length) throw new InventoryDocumentError('库存单据至少需要一个商品');
  if (!input.documentNo.trim()) throw new InventoryDocumentError('库存单号不能为空');
  if (!input.idempotencyKey.trim()) throw new InventoryDocumentError('库存操作缺少幂等标识');

  for (const line of input.lines) {
    if (!Number.isInteger(line.quantityDelta) || line.quantityDelta === 0) {
      throw new InventoryDocumentError('库存数量必须是非零整数');
    }
    if (input.documentType === 'receipt' && line.quantityDelta < 0) {
      throw new InventoryDocumentError('入库单数量不能为负数');
    }
    if (input.documentType === 'issue' && line.quantityDelta > 0) {
      throw new InventoryDocumentError('出库单数量不能为正数');
    }
  }
}
