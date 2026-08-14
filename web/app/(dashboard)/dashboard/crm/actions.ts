'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db/drizzle';
import {
  activityLogs,
  ActivityType,
  crmActivities,
  crmContacts,
  crmCustomers,
} from '@/lib/db/schema';
import { getTeamForUser, getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { canOperateInventory } from '@/lib/audit/mobile';
import { confirmSalesOrder, createSalesOrder } from '@/lib/sales/orders';

export type CrmActionState = { error?: string; success?: string };

const optionalText = z.string().trim().transform((value) => value || null);
const optionalDate = z.string().trim().transform((value) => value ? new Date(`${value}T00:00:00`) : null);

const customerSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, '请填写客户名称').max(160),
  customerType: z.enum(['company', 'individual']),
  stage: z.enum(['lead', 'qualified', 'cooperating', 'inactive']),
  source: z.enum(['manual', 'referral', 'online', 'event', 'other']),
  industry: optionalText,
  ownerId: z.coerce.number().int().positive().optional().or(z.literal('')).transform((value) => value === '' ? null : value),
  nextFollowUpAt: optionalDate,
  notes: optionalText,
});

const contactSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  customerId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, '请填写联系人姓名').max(100),
  title: optionalText,
  phone: z.string().trim().max(20).transform((value) => value || null),
  email: z.string().trim().email('邮箱格式不正确').or(z.literal('')).transform((value) => value || null),
  isPrimary: z.string().optional().transform((value) => value === 'on'),
});

const activitySchema = z.object({
  customerId: z.coerce.number().int().positive(),
  contactId: z.coerce.number().int().positive().optional().or(z.literal('')).transform((value) => value === '' ? null : value),
  activityType: z.enum(['call', 'visit', 'wechat', 'email', 'note']),
  content: z.string().trim().min(1, '请填写跟进内容').max(2000),
  happenedAt: z.string().trim().min(1).transform((value) => new Date(value)),
  nextFollowUpAt: z.string().trim().transform((value) => value ? new Date(value) : null),
});

const salesOrderSchema = z.object({
  orderNo: z.string().trim().min(1, '请填写销售单号').max(100),
  customerId: z.coerce.number().int().positive('请选择客户'),
  businessDate: z.string().trim().min(1, '请选择业务日期').transform((value) => new Date(`${value}T12:00:00+08:00`)),
  remark: optionalText,
  lines: z.string().transform((value, context) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      context.addIssue({ code: 'custom', message: '销售单商品明细格式不正确' });
      return z.NEVER;
    }
  }).pipe(z.array(z.object({
    itemId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().positive(),
    unitPriceCents: z.coerce.number().int().min(0),
  })).min(1, '请至少添加一个商品').max(100)),
});

async function getContext() {
  const [user, team] = await Promise.all([getUser(), getTeamForUser()]);
  if (!user || !team) throw new Error('登录状态已失效，请重新登录');
  return { user, team };
}

export async function saveCustomer(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const parsed = customerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '客户信息不完整' };
  const { user, team } = await getContext();
  const { id, ...values } = parsed.data;

  if (values.ownerId) {
    const owner = team.teamMembers.find((member) => member.user.id === values.ownerId);
    if (!owner) return { error: '负责人不属于当前企业' };
  }

  if (id) {
    const [current] = await db.select({ id: crmCustomers.id }).from(crmCustomers)
      .where(and(eq(crmCustomers.id, id), eq(crmCustomers.teamId, team.id), isNull(crmCustomers.archivedAt))).limit(1);
    if (!current) return { error: '客户不存在或已归档' };
    await db.transaction(async (tx) => {
      await tx.update(crmCustomers).set({ ...values, updatedAt: new Date() }).where(eq(crmCustomers.id, id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_CRM_CUSTOMER, source: 'web', detail: `更新客户《${values.name}》` });
    });
  } else {
    await db.transaction(async (tx) => {
      await tx.insert(crmCustomers).values({ ...values, teamId: team.id, createdBy: user.id });
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_CRM_CUSTOMER, source: 'web', detail: `新增客户《${values.name}》` });
    });
  }
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/activity');
  return { success: id ? '客户信息已更新' : '客户已创建' };
}

export async function archiveCustomer(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const id = Number(formData.get('id'));
  if (!Number.isInteger(id) || id <= 0) return { error: '客户参数不正确' };
  const { user, team } = await getContext();
  const [customer] = await db.select({ id: crmCustomers.id, name: crmCustomers.name }).from(crmCustomers)
    .where(and(eq(crmCustomers.id, id), eq(crmCustomers.teamId, team.id), isNull(crmCustomers.archivedAt))).limit(1);
  if (!customer) return { error: '客户不存在或已归档' };
  await db.transaction(async (tx) => {
    await tx.update(crmCustomers).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(crmCustomers.id, id));
    await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.ARCHIVE_CRM_CUSTOMER, source: 'web', detail: `归档客户《${customer.name}》` });
  });
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/activity');
  return { success: '客户已归档' };
}

export async function saveContact(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '联系人信息不完整' };
  const { user, team } = await getContext();
  const { id, ...values } = parsed.data;
  const [customer] = await db.select({ id: crmCustomers.id, name: crmCustomers.name }).from(crmCustomers)
    .where(and(eq(crmCustomers.id, values.customerId), eq(crmCustomers.teamId, team.id), isNull(crmCustomers.archivedAt))).limit(1);
  if (!customer) return { error: '关联客户不存在' };

  await db.transaction(async (tx) => {
    if (values.isPrimary) {
      await tx.update(crmContacts).set({ isPrimary: false }).where(and(eq(crmContacts.teamId, team.id), eq(crmContacts.customerId, values.customerId)));
    }
    if (id) {
      const [current] = await tx.select({ id: crmContacts.id }).from(crmContacts)
        .where(and(eq(crmContacts.id, id), eq(crmContacts.teamId, team.id), isNull(crmContacts.archivedAt))).limit(1);
      if (!current) throw new Error('联系人不存在');
      await tx.update(crmContacts).set({ ...values, updatedAt: new Date() }).where(eq(crmContacts.id, id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_CRM_CONTACT, source: 'web', detail: `更新《${customer.name}》联系人${values.name}` });
    } else {
      await tx.insert(crmContacts).values({ ...values, teamId: team.id, createdBy: user.id });
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_CRM_CONTACT, source: 'web', detail: `为《${customer.name}》新增联系人${values.name}` });
    }
  });
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/activity');
  return { success: id ? '联系人已更新' : '联系人已添加' };
}

export async function createActivity(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const parsed = activitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '跟进信息不完整' };
  const { user, team } = await getContext();
  const [customer] = await db.select({ id: crmCustomers.id, name: crmCustomers.name }).from(crmCustomers)
    .where(and(eq(crmCustomers.id, parsed.data.customerId), eq(crmCustomers.teamId, team.id), isNull(crmCustomers.archivedAt))).limit(1);
  if (!customer) return { error: '关联客户不存在' };
  if (parsed.data.contactId) {
    const [contact] = await db.select({ id: crmContacts.id }).from(crmContacts)
      .where(and(eq(crmContacts.id, parsed.data.contactId), eq(crmContacts.teamId, team.id), eq(crmContacts.customerId, customer.id))).limit(1);
    if (!contact) return { error: '联系人与客户不匹配' };
  }
  await db.transaction(async (tx) => {
    await tx.insert(crmActivities).values({ ...parsed.data, teamId: team.id, userId: user.id });
    await tx.update(crmCustomers).set({ lastContactAt: parsed.data.happenedAt, nextFollowUpAt: parsed.data.nextFollowUpAt, updatedAt: new Date() }).where(eq(crmCustomers.id, customer.id));
    await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_CRM_ACTIVITY, source: 'web', detail: `跟进客户《${customer.name}》：${parsed.data.content.slice(0, 80)}` });
  });
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/activity');
  return { success: '跟进记录已保存' };
}

export async function saveSalesOrder(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const parsed = salesOrderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '销售单信息不完整' };
  const { user, team } = await getContext();
  try {
    await createSalesOrder({ ...parsed.data, teamId: team.id, createdBy: user.id });
  } catch (error) {
    return { error: error instanceof Error ? error.message : '销售单创建失败' };
  }
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/activity');
  return { success: '销售单草稿已创建' };
}

export async function confirmSalesOrderAction(_state: CrmActionState, formData: FormData): Promise<CrmActionState> {
  const orderId = Number(formData.get('orderId'));
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: '销售单参数不正确' };
  const [{ user, team }, membership] = await Promise.all([getContext(), getTeamMembershipForUser()]);
  if (!membership || membership.teamId !== team.id || !canOperateInventory(membership.role)) {
    return { error: '只有企业所有者或仓库管理员可以确认销售单并扣减库存' };
  }
  try {
    const result = await confirmSalesOrder({ teamId: team.id, orderId, confirmedBy: user.id });
    if (result.deduplicated) return { success: '销售单已确认，无需重复操作' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : '销售单确认失败' };
  }
  revalidatePath('/dashboard/crm');
  revalidatePath('/dashboard/inventory');
  revalidatePath('/dashboard/activity');
  return { success: '销售单已确认并完成出库' };
}
