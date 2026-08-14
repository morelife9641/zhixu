import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories, inventoryDocuments, inventoryItems, inventoryMovements, inventoryOrders, teamMembers, users } from '@/lib/db/schema';
import { canOperateInventory, mobileAudit } from '@/lib/audit/mobile';
import { inventoryItemAuditLabel } from '@/lib/inventory/presentation';
import { isCategoryPresetId } from '@/lib/inventory/category-presets';
import { seedTeamCategoriesIfEmpty } from '@/lib/inventory/seed-categories';

const imageUrlSchema = z.string().trim().max(500).refine(
  (value) => value.startsWith('/uploads/') || /^https?:\/\//.test(value),
  '图片地址不正确'
);

const itemSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(100),
  variant: z.string().trim().max(100).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  description: z.string().trim().max(500).optional(),
  imageUrls: z.array(imageUrlSchema).max(5).default([]),
  unit: z.string().trim().min(1).max(20).default('件'),
  lowStockThreshold: z.number().int().min(0).default(0),
});

function unauthorized() {
  return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
}

export async function GET(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return unauthorized();

  const [products, movements, orders, initialCategories, members, auditLogs] = await Promise.all([
    db.select().from(inventoryItems).where(and(eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt))).orderBy(desc(inventoryItems.updatedAt)),
    db
      .select({
        id: inventoryMovements.id,
        itemName: inventoryItems.name,
        itemVariant: inventoryItems.variant,
        direction: inventoryMovements.direction,
        quantity: inventoryMovements.quantity,
        unit: inventoryItems.unit,
        referenceNo: inventoryMovements.referenceNo,
        note: inventoryMovements.note,
        documentType: inventoryDocuments.documentType,
        businessType: inventoryDocuments.businessType,
        sourceType: inventoryDocuments.sourceType,
        actorName: users.name,
        actorPhone: users.phone,
        createdAt: inventoryMovements.createdAt,
      })
      .from(inventoryMovements)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryMovements.itemId))
      .leftJoin(users, eq(users.id, inventoryMovements.createdBy))
      .leftJoin(inventoryDocuments, eq(inventoryDocuments.id, inventoryMovements.documentId))
      .where(eq(inventoryMovements.teamId, identity.team.id))
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(30),
    db.select().from(inventoryOrders).where(eq(inventoryOrders.teamId, identity.team.id)).orderBy(desc(inventoryOrders.createdAt)).limit(30),
    db
      .select({ id: inventoryCategories.id, parentId: inventoryCategories.parentId, name: inventoryCategories.name, code: inventoryCategories.code, sortOrder: inventoryCategories.sortOrder })
      .from(inventoryCategories)
      .where(eq(inventoryCategories.teamId, identity.team.id))
      .orderBy(inventoryCategories.sortOrder, inventoryCategories.name),
    db
      .select({ id: teamMembers.id, userId: users.id, name: users.name, phone: users.phone, email: users.email, role: teamMembers.role, joinedAt: teamMembers.joinedAt })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(eq(teamMembers.teamId, identity.team.id))
      .orderBy(teamMembers.joinedAt),
    db
      .select({ id: activityLogs.id, action: activityLogs.action, source: activityLogs.source, detail: activityLogs.detail, timestamp: activityLogs.timestamp, actorName: users.name, actorPhone: users.phone })
      .from(activityLogs)
      .leftJoin(users, eq(users.id, activityLogs.userId))
      .where(eq(activityLogs.teamId, identity.team.id))
      .orderBy(desc(activityLogs.timestamp))
      .limit(50),
  ]);

  let categories = initialCategories;
  if (!categories.length) {
    const configuredPreset = identity.team.industryPreset;
    const preset = configuredPreset && isCategoryPresetId(configuredPreset)
      ? configuredPreset
      : 'retail';
    await seedTeamCategoriesIfEmpty(identity.team.id, preset);
    categories = await db
      .select({ id: inventoryCategories.id, parentId: inventoryCategories.parentId, name: inventoryCategories.name, code: inventoryCategories.code, sortOrder: inventoryCategories.sortOrder })
      .from(inventoryCategories)
      .where(eq(inventoryCategories.teamId, identity.team.id))
      .orderBy(inventoryCategories.sortOrder, inventoryCategories.name);
  }

  return Response.json({
    team: identity.team,
    currentUser: identity.user,
    currentRole: identity.role,
    permissions: { canOperateInventory: canOperateInventory(identity.role), canManageCategories: canOperateInventory(identity.role), canManageMembers: identity.role === 'owner' },
    members,
    auditLogs,
    products,
    movements,
    orders,
    categories,
  });
}

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return unauthorized();
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有新增商品的权限' }, { status: 403 });

  const parsed = itemSchema.safeParse(await request.json());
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
    const [item] = await db.insert(inventoryItems).values({
      ...parsed.data,
      imageUrls: JSON.stringify(parsed.data.imageUrls),
      teamId: identity.team.id,
    }).returning();
    await db.insert(activityLogs).values(mobileAudit(
      identity,
      ActivityType.CREATE_INVENTORY_ITEM,
      inventoryItemAuditLabel(item),
    ));
    return Response.json({ item }, { status: 201 });
  } catch {
    return Response.json({ error: '该商品编码和规格组合已存在' }, { status: 409 });
  }
}
