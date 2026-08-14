import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryItems, inventoryMovements } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { postInventoryDocumentInTransaction } from '@/lib/inventory/documents';

const movementSchema = z.object({
  itemId: z.number().int().positive(),
  direction: z.enum(['in', 'out']),
  quantity: z.number().int().positive(),
  referenceNo: z.string().trim().max(100).optional(),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有操作库存的权限' }, { status: 403 });

  const parsed = movementSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '出入库信息不正确' }, { status: 400 });

  try {
    const movement = await db.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, parsed.data.itemId), eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
        .for('update');
      if (!item) throw new Error('商品不存在');
      const documentNo = `${parsed.data.direction === 'in' ? 'RK' : 'CK'}-${Date.now()}-${randomUUID().slice(0, 8)}`;
      const result = await postInventoryDocumentInTransaction(tx, {
        teamId: identity.team.id,
        documentNo,
        referenceNo: parsed.data.referenceNo,
        documentType: parsed.data.direction === 'in' ? 'receipt' : 'issue',
        businessType: parsed.data.direction === 'in' ? 'manual_receipt' : 'manual_issue',
        idempotencyKey: request.headers.get('idempotency-key') || `manual-movement:${randomUUID()}`,
        createdBy: identity.user.id,
        sourceType: 'mini_program_manual',
        remark: parsed.data.note,
        lines: [{
          itemId: item.id,
          quantityDelta: parsed.data.direction === 'in' ? parsed.data.quantity : -parsed.data.quantity,
          unit: item.unit,
          note: parsed.data.note,
        }],
      });
      await tx.insert(activityLogs).values(mobileAudit(
        identity,
        parsed.data.direction === 'in' ? ActivityType.INVENTORY_IN : ActivityType.INVENTORY_OUT,
        `《${item.name}${item.variant ? `（${item.variant}）` : ''}》${parsed.data.quantity}${item.unit}${parsed.data.referenceNo ? `；单号 ${parsed.data.referenceNo}` : ''}${parsed.data.note ? `；${parsed.data.note}` : ''}`,
      ));
      const [created] = await tx
        .select()
        .from(inventoryMovements)
        .where(eq(inventoryMovements.documentId, result.document.id))
        .limit(1);
      return created;
    });
    return Response.json({ movement });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '操作失败' }, { status: 400 });
  }
}
