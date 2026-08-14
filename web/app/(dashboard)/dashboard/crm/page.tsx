import { and, desc, eq, isNull } from 'drizzle-orm';
import { CrmWorkspace } from '@/components/crm/crm-workspace';
import { db } from '@/lib/db/drizzle';
import { crmActivities, crmContacts, crmCustomers, inventoryItems, salesOrderLines, salesOrders, users } from '@/lib/db/schema';
import { getTeamForUser, getTeamMembershipForUser } from '@/lib/db/queries';
import { canOperateInventory } from '@/lib/audit/mobile';
import { requireEnabledModule } from '@/lib/modules/access';

const views = ['customers', 'contacts', 'activities', 'orders', 'settings'] as const;
type CrmView = (typeof views)[number];

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireEnabledModule('crm');
  const [team, membership, params] = await Promise.all([
    getTeamForUser(),
    getTeamMembershipForUser(),
    searchParams,
  ]);
  if (!team) return null;
  const initialView: CrmView = views.includes(params.view as CrmView) ? params.view as CrmView : 'customers';

  const [customerRows, contactRows, activityRows, salesOrderRows, salesOrderLineRows, productRows] = await Promise.all([
    db.select({
      id: crmCustomers.id,
      name: crmCustomers.name,
      customerType: crmCustomers.customerType,
      stage: crmCustomers.stage,
      source: crmCustomers.source,
      industry: crmCustomers.industry,
      ownerId: crmCustomers.ownerId,
      ownerName: users.name,
      ownerPhone: users.phone,
      notes: crmCustomers.notes,
      lastContactAt: crmCustomers.lastContactAt,
      nextFollowUpAt: crmCustomers.nextFollowUpAt,
      createdAt: crmCustomers.createdAt,
    }).from(crmCustomers)
      .leftJoin(users, eq(users.id, crmCustomers.ownerId))
      .where(and(eq(crmCustomers.teamId, team.id), isNull(crmCustomers.archivedAt)))
      .orderBy(desc(crmCustomers.updatedAt), desc(crmCustomers.id)),
    db.select({
      id: crmContacts.id,
      customerId: crmContacts.customerId,
      customerName: crmCustomers.name,
      name: crmContacts.name,
      title: crmContacts.title,
      phone: crmContacts.phone,
      email: crmContacts.email,
      isPrimary: crmContacts.isPrimary,
      updatedAt: crmContacts.updatedAt,
    }).from(crmContacts)
      .innerJoin(crmCustomers, eq(crmCustomers.id, crmContacts.customerId))
      .where(and(eq(crmContacts.teamId, team.id), isNull(crmContacts.archivedAt), isNull(crmCustomers.archivedAt)))
      .orderBy(desc(crmContacts.isPrimary), desc(crmContacts.updatedAt)),
    db.select({
      id: crmActivities.id,
      customerId: crmActivities.customerId,
      customerName: crmCustomers.name,
      contactId: crmActivities.contactId,
      contactName: crmContacts.name,
      userName: users.name,
      userPhone: users.phone,
      activityType: crmActivities.activityType,
      content: crmActivities.content,
      happenedAt: crmActivities.happenedAt,
      nextFollowUpAt: crmActivities.nextFollowUpAt,
    }).from(crmActivities)
      .innerJoin(crmCustomers, eq(crmCustomers.id, crmActivities.customerId))
      .leftJoin(crmContacts, eq(crmContacts.id, crmActivities.contactId))
      .leftJoin(users, eq(users.id, crmActivities.userId))
      .where(eq(crmActivities.teamId, team.id))
      .orderBy(desc(crmActivities.happenedAt), desc(crmActivities.id))
      .limit(300),
    db.select({
      id: salesOrders.id,
      orderNo: salesOrders.orderNo,
      customerId: salesOrders.customerId,
      customerName: crmCustomers.name,
      status: salesOrders.status,
      businessDate: salesOrders.businessDate,
      totalAmountCents: salesOrders.totalAmountCents,
      remark: salesOrders.remark,
      inventoryDocumentId: salesOrders.inventoryDocumentId,
      createdAt: salesOrders.createdAt,
    }).from(salesOrders)
      .innerJoin(crmCustomers, eq(crmCustomers.id, salesOrders.customerId))
      .where(eq(salesOrders.teamId, team.id))
      .orderBy(desc(salesOrders.businessDate), desc(salesOrders.id))
      .limit(200),
    db.select({
      id: salesOrderLines.id,
      salesOrderId: salesOrderLines.salesOrderId,
      itemId: salesOrderLines.itemId,
      itemName: inventoryItems.name,
      variant: inventoryItems.variant,
      sku: inventoryItems.sku,
      quantity: salesOrderLines.quantity,
      unit: salesOrderLines.unit,
      unitPriceCents: salesOrderLines.unitPriceCents,
      amountCents: salesOrderLines.amountCents,
    }).from(salesOrderLines)
      .innerJoin(inventoryItems, eq(inventoryItems.id, salesOrderLines.itemId))
      .where(eq(salesOrderLines.teamId, team.id))
      .orderBy(salesOrderLines.salesOrderId, salesOrderLines.lineNo),
    db.select({
      id: inventoryItems.id,
      name: inventoryItems.name,
      sku: inventoryItems.sku,
      variant: inventoryItems.variant,
      unit: inventoryItems.unit,
      stock: inventoryItems.stock,
    }).from(inventoryItems)
      .where(and(eq(inventoryItems.teamId, team.id), isNull(inventoryItems.archivedAt)))
      .orderBy(inventoryItems.name, inventoryItems.variant),
  ]);

  const contactCount = new Map<number, number>();
  contactRows.forEach((contact) => contactCount.set(contact.customerId, (contactCount.get(contact.customerId) || 0) + 1));

  return <CrmWorkspace
    initialView={initialView}
    canConfirmSalesOrders={Boolean(membership && membership.teamId === team.id && canOperateInventory(membership.role))}
    members={team.teamMembers.map((member) => ({ id: member.user.id, name: member.user.name || member.user.phone || member.user.email, phone: member.user.phone }))}
    customers={customerRows.map((customer) => ({
      ...customer,
      ownerName: customer.ownerName || customer.ownerPhone,
      lastContactAt: customer.lastContactAt?.toISOString() || null,
      nextFollowUpAt: customer.nextFollowUpAt?.toISOString() || null,
      createdAt: customer.createdAt.toISOString(),
      contactCount: contactCount.get(customer.id) || 0,
    }))}
    contacts={contactRows.map((contact) => ({ ...contact, updatedAt: contact.updatedAt.toISOString() }))}
    activities={activityRows.map((activity) => ({
      ...activity,
      userName: activity.userName || activity.userPhone,
      happenedAt: activity.happenedAt.toISOString(),
      nextFollowUpAt: activity.nextFollowUpAt?.toISOString() || null,
    }))}
    products={productRows}
    salesOrders={salesOrderRows.map((order) => ({
      ...order,
      businessDate: order.businessDate.toISOString(),
      createdAt: order.createdAt.toISOString(),
      lines: salesOrderLineRows.filter((line) => line.salesOrderId === order.id),
    }))}
  />;
}
