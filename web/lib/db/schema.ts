import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }),
  email: varchar('email', { length: 255 }).notNull().unique(),
  phone: varchar('phone', { length: 20 }).unique(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 20 }).notNull().default('member'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  industryPreset: varchar('industry_preset', { length: 50 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  stripeProductId: text('stripe_product_id'),
  planName: varchar('plan_name', { length: 50 }),
  subscriptionStatus: varchar('subscription_status', { length: 20 }),
});

export const teamMembers = pgTable('team_members', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  role: varchar('role', { length: 50 }).notNull(),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

// A module belongs to a team, not to a user. This keeps product data and
// navigation consistent for everyone working in the same organization.
export const teamModules = pgTable(
  'team_modules',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    moduleId: varchar('module_id', { length: 50 }).notNull(),
    enabled: boolean('enabled').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('team_modules_team_module_idx').on(
      table.teamId,
      table.moduleId
    ),
  ]
);

// Inventory data is always scoped to a team. A company can therefore share one
// database with other companies without exposing stock, orders, or movements.
export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    name: varchar('name', { length: 160 }).notNull(),
    sku: varchar('sku', { length: 100 }).notNull(),
    // A SKU can have several sellable variants, for example the same garment in size 41 and 42.
    variant: varchar('variant', { length: 100 }).notNull().default(''),
    categoryId: integer('category_id'),
    description: text('description'),
    imageUrls: text('image_urls').notNull().default('[]'),
    unit: varchar('unit', { length: 20 }).notNull().default('件'),
    stock: integer('stock').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    archivedAt: timestamp('archived_at'),
  },
  (table) => [
    uniqueIndex('inventory_items_team_sku_variant_idx').on(table.teamId, table.sku, table.variant),
  ]
);

// Categories are copied into each team's own tree during onboarding. This lets
// one company rename or extend its categories without changing another team.
export const inventoryCategories = pgTable(
  'inventory_categories',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    parentId: integer('parent_id'),
    name: varchar('name', { length: 100 }).notNull(),
    code: varchar('code', { length: 120 }).notNull(),
    source: varchar('source', { length: 20 }).notNull().default('preset'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('inventory_categories_team_code_idx').on(table.teamId, table.code),
  ]
);

export const warehouses = pgTable(
  'warehouses',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    name: varchar('name', { length: 100 }).notNull(),
    code: varchar('code', { length: 50 }).notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('warehouses_team_code_idx').on(table.teamId, table.code),
  ]
);

export const inventoryDocuments = pgTable(
  'inventory_documents',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    documentNo: varchar('document_no', { length: 100 }).notNull(),
    documentType: varchar('document_type', { length: 20 }).notNull(),
    businessType: varchar('business_type', { length: 30 }).notNull(),
    docStatus: varchar('doc_status', { length: 20 }).notNull().default('draft'),
    businessDate: timestamp('business_date').notNull().defaultNow(),
    sourceType: varchar('source_type', { length: 50 }),
    sourceId: varchar('source_id', { length: 100 }),
    counterpartyName: varchar('counterparty_name', { length: 160 }),
    remark: text('remark'),
    idempotencyKey: varchar('idempotency_key', { length: 160 }).notNull(),
    createdBy: integer('created_by').references(() => users.id),
    confirmedBy: integer('confirmed_by').references(() => users.id),
    cancelledBy: integer('cancelled_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    confirmedAt: timestamp('confirmed_at'),
    cancelledAt: timestamp('cancelled_at'),
  },
  (table) => [
    uniqueIndex('inventory_documents_team_no_idx').on(table.teamId, table.documentNo),
    uniqueIndex('inventory_documents_team_idempotency_idx').on(table.teamId, table.idempotencyKey),
  ]
);

export const inventoryDocumentLines = pgTable('inventory_document_lines', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  documentId: integer('document_id')
    .notNull()
    .references(() => inventoryDocuments.id),
  lineNo: integer('line_no').notNull(),
  itemId: integer('item_id')
    .notNull()
    .references(() => inventoryItems.id),
  fromWarehouseId: integer('from_warehouse_id').references(() => warehouses.id),
  toWarehouseId: integer('to_warehouse_id').references(() => warehouses.id),
  quantity: integer('quantity').notNull(),
  quantityDelta: integer('quantity_delta').notNull(),
  unit: varchar('unit', { length: 20 }).notNull(),
  unitPriceCents: integer('unit_price_cents'),
  amountCents: integer('amount_cents'),
  sourceLineId: varchar('source_line_id', { length: 100 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const stockBalances = pgTable(
  'stock_balances',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    itemId: integer('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    warehouseId: integer('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    quantity: integer('quantity').notNull().default(0),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('stock_balances_team_item_warehouse_idx').on(
      table.teamId,
      table.itemId,
      table.warehouseId
    ),
  ]
);

export const stockLedgerEntries = pgTable(
  'stock_ledger_entries',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    itemId: integer('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    warehouseId: integer('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    documentId: integer('document_id')
      .notNull()
      .references(() => inventoryDocuments.id),
    documentLineId: integer('document_line_id')
      .notNull()
      .references(() => inventoryDocumentLines.id),
    quantityDelta: integer('quantity_delta').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    occurredAt: timestamp('occurred_at').notNull().defaultNow(),
    createdBy: integer('created_by').references(() => users.id),
    reversalOfEntryId: integer('reversal_of_entry_id'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('stock_ledger_document_line_warehouse_idx').on(
      table.documentLineId,
      table.warehouseId
    ),
  ]
);

export const inventoryMovements = pgTable('inventory_movements', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  itemId: integer('item_id')
    .notNull()
    .references(() => inventoryItems.id),
  direction: varchar('direction', { length: 10 }).notNull(),
  quantity: integer('quantity').notNull(),
  referenceNo: varchar('reference_no', { length: 100 }),
  note: text('note'),
  warehouseId: integer('warehouse_id').references(() => warehouses.id),
  documentId: integer('document_id').references(() => inventoryDocuments.id),
  documentLineId: integer('document_line_id').references(() => inventoryDocumentLines.id),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const inventoryOrders = pgTable(
  'inventory_orders',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    itemId: integer('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    orderNo: varchar('order_no', { length: 100 }).notNull(),
    customerName: varchar('customer_name', { length: 160 }),
    quantity: integer('quantity').notNull(),
    totalAmountCents: integer('total_amount_cents').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('completed'),
    note: text('note'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('inventory_orders_team_order_item_idx').on(table.teamId, table.orderNo, table.itemId),
  ]
);

export const crmCustomers = pgTable(
  'crm_customers',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    name: varchar('name', { length: 160 }).notNull(),
    customerType: varchar('customer_type', { length: 20 }).notNull().default('company'),
    stage: varchar('stage', { length: 30 }).notNull().default('lead'),
    source: varchar('source', { length: 50 }).notNull().default('manual'),
    industry: varchar('industry', { length: 80 }),
    ownerId: integer('owner_id').references(() => users.id),
    notes: text('notes'),
    lastContactAt: timestamp('last_contact_at'),
    nextFollowUpAt: timestamp('next_follow_up_at'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    archivedAt: timestamp('archived_at'),
  },
  (table) => [
    index('crm_customers_team_stage_idx').on(table.teamId, table.stage),
    index('crm_customers_team_updated_idx').on(table.teamId, table.updatedAt),
  ]
);

export const crmContacts = pgTable(
  'crm_contacts',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    customerId: integer('customer_id')
      .notNull()
      .references(() => crmCustomers.id),
    name: varchar('name', { length: 100 }).notNull(),
    title: varchar('title', { length: 80 }),
    phone: varchar('phone', { length: 20 }),
    email: varchar('email', { length: 255 }),
    isPrimary: boolean('is_primary').notNull().default(false),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    archivedAt: timestamp('archived_at'),
  },
  (table) => [
    index('crm_contacts_team_customer_idx').on(table.teamId, table.customerId),
  ]
);

export const crmActivities = pgTable(
  'crm_activities',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    customerId: integer('customer_id')
      .notNull()
      .references(() => crmCustomers.id),
    contactId: integer('contact_id').references(() => crmContacts.id),
    userId: integer('user_id').references(() => users.id),
    activityType: varchar('activity_type', { length: 30 }).notNull().default('note'),
    content: text('content').notNull(),
    happenedAt: timestamp('happened_at').notNull().defaultNow(),
    nextFollowUpAt: timestamp('next_follow_up_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('crm_activities_team_customer_time_idx').on(table.teamId, table.customerId, table.happenedAt),
  ]
);

export const salesOrders = pgTable(
  'sales_orders',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id').notNull().references(() => teams.id),
    orderNo: varchar('order_no', { length: 100 }).notNull(),
    customerId: integer('customer_id').notNull().references(() => crmCustomers.id),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    businessDate: timestamp('business_date').notNull().defaultNow(),
    totalAmountCents: integer('total_amount_cents').notNull().default(0),
    remark: text('remark'),
    inventoryDocumentId: integer('inventory_document_id').references(() => inventoryDocuments.id),
    createdBy: integer('created_by').references(() => users.id),
    confirmedBy: integer('confirmed_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    confirmedAt: timestamp('confirmed_at'),
  },
  (table) => [
    uniqueIndex('sales_orders_team_order_no_idx').on(table.teamId, table.orderNo),
    index('sales_orders_team_status_date_idx').on(table.teamId, table.status, table.businessDate),
  ]
);

export const salesOrderLines = pgTable(
  'sales_order_lines',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id').notNull().references(() => teams.id),
    salesOrderId: integer('sales_order_id').notNull().references(() => salesOrders.id),
    lineNo: integer('line_no').notNull(),
    itemId: integer('item_id').notNull().references(() => inventoryItems.id),
    quantity: integer('quantity').notNull(),
    unit: varchar('unit', { length: 20 }).notNull(),
    unitPriceCents: integer('unit_price_cents').notNull().default(0),
    amountCents: integer('amount_cents').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('sales_order_lines_order_idx').on(table.salesOrderId, table.lineNo)]
);

export const recruitingPositions = pgTable(
  'recruiting_positions',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    title: varchar('title', { length: 120 }).notNull(),
    department: varchar('department', { length: 80 }),
    employmentType: varchar('employment_type', { length: 30 }).notNull().default('full_time'),
    workplace: varchar('workplace', { length: 30 }).notNull().default('onsite'),
    location: varchar('location', { length: 120 }),
    headcount: integer('headcount').notNull().default(1),
    status: varchar('status', { length: 20 }).notNull().default('open'),
    description: text('description'),
    ownerId: integer('owner_id').references(() => users.id),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    archivedAt: timestamp('archived_at'),
  },
  (table) => [
    index('recruiting_positions_team_status_idx').on(table.teamId, table.status),
  ]
);

export const recruitingCandidates = pgTable(
  'recruiting_candidates',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    positionId: integer('position_id').references(() => recruitingPositions.id),
    name: varchar('name', { length: 100 }).notNull(),
    phone: varchar('phone', { length: 20 }),
    email: varchar('email', { length: 255 }),
    source: varchar('source', { length: 50 }).notNull().default('manual'),
    stage: varchar('stage', { length: 30 }).notNull().default('new'),
    currentCompany: varchar('current_company', { length: 160 }),
    currentTitle: varchar('current_title', { length: 120 }),
    resumeUrl: text('resume_url'),
    notes: text('notes'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    archivedAt: timestamp('archived_at'),
  },
  (table) => [
    index('recruiting_candidates_team_stage_idx').on(table.teamId, table.stage),
    index('recruiting_candidates_team_position_idx').on(table.teamId, table.positionId),
  ]
);

export const recruitingInterviews = pgTable(
  'recruiting_interviews',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    candidateId: integer('candidate_id')
      .notNull()
      .references(() => recruitingCandidates.id),
    positionId: integer('position_id').references(() => recruitingPositions.id),
    interviewerId: integer('interviewer_id').references(() => users.id),
    scheduledAt: timestamp('scheduled_at').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    method: varchar('method', { length: 30 }).notNull().default('onsite'),
    location: varchar('location', { length: 200 }),
    status: varchar('status', { length: 20 }).notNull().default('scheduled'),
    feedback: text('feedback'),
    rating: integer('rating'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('recruiting_interviews_team_schedule_idx').on(table.teamId, table.scheduledAt),
  ]
);

export const recruitingSettings = pgTable(
  'recruiting_settings',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id),
    defaultInterviewDuration: integer('default_interview_duration').notNull().default(60),
    defaultInterviewMethod: varchar('default_interview_method', { length: 30 }).notNull().default('onsite'),
    duplicatePolicy: varchar('duplicate_policy', { length: 30 }).notNull().default('phone_or_email'),
    updatedBy: integer('updated_by').references(() => users.id),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('recruiting_settings_team_idx').on(table.teamId)]
);

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  userId: integer('user_id').references(() => users.id),
  action: text('action').notNull(),
  source: varchar('source', { length: 30 }).notNull().default('web'),
  detail: text('detail'),
  timestamp: timestamp('timestamp').notNull().defaultNow(),
  ipAddress: varchar('ip_address', { length: 45 }),
});

export const invitations = pgTable('invitations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 20 }),
  inviteCode: varchar('invite_code', { length: 32 }).notNull().unique(),
  role: varchar('role', { length: 50 }).notNull(),
  invitedBy: integer('invited_by')
    .notNull()
    .references(() => users.id),
  invitedAt: timestamp('invited_at').notNull().defaultNow(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
});

export const teamsRelations = relations(teams, ({ many }) => ({
  teamMembers: many(teamMembers),
  teamModules: many(teamModules),
  activityLogs: many(activityLogs),
  invitations: many(invitations),
}));

export const usersRelations = relations(users, ({ many }) => ({
  teamMembers: many(teamMembers),
  invitationsSent: many(invitations),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  team: one(teams, {
    fields: [invitations.teamId],
    references: [teams.id],
  }),
  invitedBy: one(users, {
    fields: [invitations.invitedBy],
    references: [users.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  user: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
  team: one(teams, {
    fields: [teamMembers.teamId],
    references: [teams.id],
  }),
}));

export const teamModulesRelations = relations(teamModules, ({ one }) => ({
  team: one(teams, {
    fields: [teamModules.teamId],
    references: [teams.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  team: one(teams, {
    fields: [activityLogs.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type NewTeam = typeof teams.$inferInsert;
export type TeamMember = typeof teamMembers.$inferSelect;
export type NewTeamMember = typeof teamMembers.$inferInsert;
export type TeamModule = typeof teamModules.$inferSelect;
export type NewTeamModule = typeof teamModules.$inferInsert;
export type InventoryItem = typeof inventoryItems.$inferSelect;
export type NewInventoryItem = typeof inventoryItems.$inferInsert;
export type InventoryCategory = typeof inventoryCategories.$inferSelect;
export type NewInventoryCategory = typeof inventoryCategories.$inferInsert;
export type Warehouse = typeof warehouses.$inferSelect;
export type NewWarehouse = typeof warehouses.$inferInsert;
export type InventoryDocument = typeof inventoryDocuments.$inferSelect;
export type NewInventoryDocument = typeof inventoryDocuments.$inferInsert;
export type InventoryDocumentLine = typeof inventoryDocumentLines.$inferSelect;
export type NewInventoryDocumentLine = typeof inventoryDocumentLines.$inferInsert;
export type StockBalance = typeof stockBalances.$inferSelect;
export type NewStockBalance = typeof stockBalances.$inferInsert;
export type StockLedgerEntry = typeof stockLedgerEntries.$inferSelect;
export type NewStockLedgerEntry = typeof stockLedgerEntries.$inferInsert;
export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type NewInventoryMovement = typeof inventoryMovements.$inferInsert;
export type InventoryOrder = typeof inventoryOrders.$inferSelect;
export type NewInventoryOrder = typeof inventoryOrders.$inferInsert;
export type CrmCustomer = typeof crmCustomers.$inferSelect;
export type CrmContact = typeof crmContacts.$inferSelect;
export type CrmActivity = typeof crmActivities.$inferSelect;
export type SalesOrder = typeof salesOrders.$inferSelect;
export type SalesOrderLine = typeof salesOrderLines.$inferSelect;
export type RecruitingPosition = typeof recruitingPositions.$inferSelect;
export type RecruitingCandidate = typeof recruitingCandidates.$inferSelect;
export type RecruitingInterview = typeof recruitingInterviews.$inferSelect;
export type RecruitingSetting = typeof recruitingSettings.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;
export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;
export type TeamDataWithMembers = Team & {
  teamMembers: (TeamMember & {
    user: Pick<User, 'id' | 'name' | 'email' | 'phone'>;
  })[];
};

export enum ActivityType {
  SIGN_UP = 'SIGN_UP',
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
  UPDATE_PASSWORD = 'UPDATE_PASSWORD',
  DELETE_ACCOUNT = 'DELETE_ACCOUNT',
  UPDATE_ACCOUNT = 'UPDATE_ACCOUNT',
  UPDATE_TEAM_PROFILE = 'UPDATE_TEAM_PROFILE',
  CREATE_TEAM = 'CREATE_TEAM',
  REMOVE_TEAM_MEMBER = 'REMOVE_TEAM_MEMBER',
  INVITE_TEAM_MEMBER = 'INVITE_TEAM_MEMBER',
  ACCEPT_INVITATION = 'ACCEPT_INVITATION',
  CREATE_INVENTORY_ITEM = 'CREATE_INVENTORY_ITEM',
  UPDATE_INVENTORY_ITEM = 'UPDATE_INVENTORY_ITEM',
  DELETE_INVENTORY_ITEM = 'DELETE_INVENTORY_ITEM',
  INVENTORY_IN = 'INVENTORY_IN',
  INVENTORY_OUT = 'INVENTORY_OUT',
  RECORD_SALE = 'RECORD_SALE',
  IMPORT_INVENTORY = 'IMPORT_INVENTORY',
  OCR_IMPORT_INVENTORY = 'OCR_IMPORT_INVENTORY',
  CREATE_INVENTORY_CATEGORY = 'CREATE_INVENTORY_CATEGORY',
  UPDATE_INVENTORY_CATEGORY = 'UPDATE_INVENTORY_CATEGORY',
  DELETE_INVENTORY_CATEGORY = 'DELETE_INVENTORY_CATEGORY',
  UPDATE_MEMBER_ROLE = 'UPDATE_MEMBER_ROLE',
  CREATE_CRM_CUSTOMER = 'CREATE_CRM_CUSTOMER',
  UPDATE_CRM_CUSTOMER = 'UPDATE_CRM_CUSTOMER',
  ARCHIVE_CRM_CUSTOMER = 'ARCHIVE_CRM_CUSTOMER',
  CREATE_CRM_CONTACT = 'CREATE_CRM_CONTACT',
  UPDATE_CRM_CONTACT = 'UPDATE_CRM_CONTACT',
  CREATE_CRM_ACTIVITY = 'CREATE_CRM_ACTIVITY',
  CREATE_SALES_ORDER = 'CREATE_SALES_ORDER',
  CONFIRM_SALES_ORDER = 'CONFIRM_SALES_ORDER',
  CREATE_RECRUITING_POSITION = 'CREATE_RECRUITING_POSITION',
  UPDATE_RECRUITING_POSITION = 'UPDATE_RECRUITING_POSITION',
  CREATE_RECRUITING_CANDIDATE = 'CREATE_RECRUITING_CANDIDATE',
  UPDATE_RECRUITING_CANDIDATE = 'UPDATE_RECRUITING_CANDIDATE',
  CREATE_RECRUITING_INTERVIEW = 'CREATE_RECRUITING_INTERVIEW',
  UPDATE_RECRUITING_INTERVIEW = 'UPDATE_RECRUITING_INTERVIEW',
  UPDATE_RECRUITING_SETTINGS = 'UPDATE_RECRUITING_SETTINGS',
}
