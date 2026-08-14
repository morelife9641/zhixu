import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, inventoryCategories } from '@/lib/db/schema';
import { mobileAudit } from '@/lib/audit/mobile';

const categorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  parentId: z.number().int().positive().nullable().optional(),
});

function canManageCategories(role: string) {
  return role === 'owner' || role === 'warehouse_manager';
}

export async function GET(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  const categories = await db
    .select()
    .from(inventoryCategories)
    .where(and(eq(inventoryCategories.teamId, identity.team.id), eq(inventoryCategories.isActive, true)))
    .orderBy(asc(inventoryCategories.sortOrder), asc(inventoryCategories.name));
  return Response.json({ categories });
}

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canManageCategories(identity.role)) return Response.json({ error: '你没有管理分类的权限' }, { status: 403 });

  const parsed = categorySchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '分类名称不正确' }, { status: 400 });
  if (parsed.data.parentId) {
    const parent = await db
      .select({ id: inventoryCategories.id })
      .from(inventoryCategories)
      .where(and(eq(inventoryCategories.id, parsed.data.parentId), eq(inventoryCategories.teamId, identity.team.id)))
      .limit(1);
    if (!parent[0]) return Response.json({ error: '上级分类不存在' }, { status: 400 });
  }

  const code = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const [category] = await db
    .insert(inventoryCategories)
    .values({ teamId: identity.team.id, parentId: parsed.data.parentId ?? null, name: parsed.data.name, code, source: 'custom' })
    .returning();
  await db.insert(activityLogs).values(mobileAudit(identity, ActivityType.CREATE_INVENTORY_CATEGORY, `《${category.name}》`));
  return Response.json({ category }, { status: 201 });
}
