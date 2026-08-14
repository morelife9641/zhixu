'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CircleUserRound,
  ContactRound,
  MessageSquareText,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Trash2,
  UserRoundCheck,
  Users,
} from 'lucide-react';
import { ModuleWorkspace } from '@/components/business/module-workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { archiveCustomer, confirmSalesOrderAction, createActivity, saveContact, saveCustomer, saveSalesOrder, type CrmActionState } from '@/app/(dashboard)/dashboard/crm/actions';

type CrmView = 'customers' | 'contacts' | 'activities' | 'orders' | 'settings';
type Customer = {
  id: number; name: string; customerType: string; stage: string; source: string; industry: string | null;
  ownerId: number | null; ownerName: string | null; notes: string | null; lastContactAt: string | null;
  nextFollowUpAt: string | null; createdAt: string; contactCount: number;
};
type Contact = {
  id: number; customerId: number; customerName: string; name: string; title: string | null; phone: string | null;
  email: string | null; isPrimary: boolean; updatedAt: string;
};
type Activity = {
  id: number; customerId: number; customerName: string; contactId: number | null; contactName: string | null;
  userName: string | null; activityType: string; content: string; happenedAt: string; nextFollowUpAt: string | null;
};
type Member = { id: number; name: string; phone: string | null };
type Product = { id: number; name: string; sku: string; variant: string; unit: string; stock: number };
type SalesOrderLine = { id: number; itemId: number; itemName: string; variant: string; sku: string; quantity: number; unit: string; unitPriceCents: number; amountCents: number };
type SalesOrder = { id: number; orderNo: string; customerId: number; customerName: string; status: string; businessDate: string; totalAmountCents: number; remark: string | null; inventoryDocumentId: number | null; createdAt: string; lines: SalesOrderLine[] };

const tabs = [
  { id: 'customers', label: '客户', icon: Building2 },
  { id: 'contacts', label: '联系人', icon: ContactRound },
  { id: 'activities', label: '跟进记录', icon: MessageSquareText },
  { id: 'orders', label: '销售单', icon: ShoppingBag },
  { id: 'settings', label: '设置', icon: Settings2 },
] satisfies { id: CrmView; label: string; icon: typeof Users }[];

const stageLabels: Record<string, string> = { lead: '潜在线索', qualified: '已确认需求', cooperating: '合作中', inactive: '暂不跟进' };
const sourceLabels: Record<string, string> = { manual: '手动录入', referral: '客户转介绍', online: '线上渠道', event: '活动获客', other: '其他' };
const activityLabels: Record<string, string> = { call: '电话', visit: '拜访', wechat: '微信', email: '邮件', note: '备注' };

export function CrmWorkspace({ customers, contacts, activities, members, products, salesOrders, initialView, canConfirmSalesOrders }: {
  customers: Customer[]; contacts: Contact[]; activities: Activity[]; members: Member[]; products: Product[]; salesOrders: SalesOrder[]; initialView: CrmView; canConfirmSalesOrders: boolean;
}) {
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('all');
  const [dialog, setDialog] = useState<'customer' | 'contact' | 'activity' | 'order' | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  function changeView(next: CrmView) {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set('view', next);
    window.history.replaceState(window.history.state, '', url);
  }

  const visibleCustomers = useMemo(() => customers.filter((customer) => {
    const matchesQuery = !query || [customer.name, customer.industry, customer.ownerName].some((value) => value?.toLowerCase().includes(query.toLowerCase()));
    return matchesQuery && (stage === 'all' || customer.stage === stage);
  }), [customers, query, stage]);
  const openCustomers = customers.filter((item) => item.stage !== 'inactive').length;
  const dueFollowUps = customers.filter((item) => item.nextFollowUpAt && new Date(item.nextFollowUpAt) <= endOfToday()).length;

  const action = view === 'settings' ? null : (
    <Button onClick={() => {
      setSelectedCustomer(null); setSelectedContact(null);
      setDialog(view === 'customers' ? 'customer' : view === 'contacts' ? 'contact' : view === 'activities' ? 'activity' : 'order');
    }}><Plus />{view === 'customers' ? '新增客户' : view === 'contacts' ? '新增联系人' : view === 'activities' ? '记录跟进' : '新建销售单'}</Button>
  );

  return (
    <>
      <ModuleWorkspace
        title='客户管理'
        description='把客户档案、联系人和每一次沟通集中在同一条关系链上。'
        icon={Users}
        value={view}
        onValueChange={changeView}
        tabs={tabs}
        actions={action}
        panels={{
          customers: <CustomersPanel customers={visibleCustomers} total={customers.length} active={openCustomers} due={dueFollowUps} query={query} stage={stage} onQuery={setQuery} onStage={setStage} onEdit={(customer) => { setSelectedCustomer(customer); setDialog('customer'); }} />,
          contacts: <ContactsPanel contacts={contacts} onEdit={(contact) => { setSelectedContact(contact); setDialog('contact'); }} />,
          activities: <ActivitiesPanel activities={activities} />,
          orders: <SalesOrdersPanel orders={salesOrders} canConfirm={canConfirmSalesOrders} />,
          settings: <CrmSettingsPanel memberCount={members.length} />,
        }}
      />
      <Dialog open={dialog === 'customer'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent><CustomerForm customer={selectedCustomer} members={members} onDone={() => setDialog(null)} /></DialogContent>
      </Dialog>
      <Dialog open={dialog === 'contact'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent><ContactForm contact={selectedContact} customers={customers} onDone={() => setDialog(null)} /></DialogContent>
      </Dialog>
      <Dialog open={dialog === 'activity'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent><ActivityForm customers={customers} contacts={contacts} onDone={() => setDialog(null)} /></DialogContent>
      </Dialog>
      <Dialog open={dialog === 'order'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className='max-w-3xl'><SalesOrderForm customers={customers} products={products} onDone={() => setDialog(null)} /></DialogContent>
      </Dialog>
    </>
  );
}

function CustomersPanel({ customers, total, active, due, query, stage, onQuery, onStage, onEdit }: {
  customers: Customer[]; total: number; active: number; due: number; query: string; stage: string;
  onQuery: (value: string) => void; onStage: (value: string) => void; onEdit: (customer: Customer) => void;
}) {
  return <div className='space-y-4'>
    <div className='grid gap-3 sm:grid-cols-3'>
      <Metric label='客户总数' value={total} icon={Building2} />
      <Metric label='持续跟进' value={active} icon={UserRoundCheck} />
      <Metric label='今日待跟进' value={due} icon={CalendarClock} warn={due > 0} />
    </div>
    <div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'>
      <div className='flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='relative max-w-sm flex-1'><Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400' /><Input value={query} onChange={(event) => onQuery(event.target.value)} placeholder='搜索客户、行业或负责人' className='pl-9' /></div>
        <select value={stage} onChange={(event) => onStage(event.target.value)} className={selectClass}><option value='all'>全部阶段</option>{Object.entries(stageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </div>
      {customers.length ? <div className='overflow-x-auto'><table className='w-full min-w-[900px] text-left text-sm'><thead className='bg-slate-50/80 text-xs text-slate-500'><tr><Th>客户</Th><Th>阶段</Th><Th>联系人</Th><Th>负责人</Th><Th>最近联系</Th><Th>下次跟进</Th><Th className='text-right'>操作</Th></tr></thead><tbody className='divide-y divide-slate-100'>{customers.map((customer) => <tr key={customer.id} className='hover:bg-slate-50/70'><Td><div className='font-medium text-slate-900'>{customer.name}</div><div className='mt-1 text-xs text-slate-400'>{customer.industry || (customer.customerType === 'company' ? '企业客户' : '个人客户')}</div></Td><Td><StatusBadge>{stageLabels[customer.stage] || customer.stage}</StatusBadge></Td><Td>{customer.contactCount} 人</Td><Td>{customer.ownerName || '未分配'}</Td><Td>{formatDate(customer.lastContactAt)}</Td><Td className={customer.nextFollowUpAt && new Date(customer.nextFollowUpAt) <= endOfToday() ? 'font-medium text-amber-700' : ''}>{formatDate(customer.nextFollowUpAt)}</Td><Td className='text-right'><Button variant='ghost' size='sm' onClick={() => onEdit(customer)}>编辑</Button></Td></tr>)}</tbody></table></div> : <Empty title='还没有符合条件的客户' description='新增第一个客户后，可以继续维护联系人与跟进记录。' icon={Building2} />}
    </div>
  </div>;
}

function ContactsPanel({ contacts, onEdit }: { contacts: Contact[]; onEdit: (contact: Contact) => void }) {
  return <div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'>
    {contacts.length ? <div className='overflow-x-auto'><table className='w-full min-w-[840px] text-left text-sm'><thead className='bg-slate-50/80 text-xs text-slate-500'><tr><Th>联系人</Th><Th>所属客户</Th><Th>职务</Th><Th>手机号</Th><Th>邮箱</Th><Th className='text-right'>操作</Th></tr></thead><tbody className='divide-y divide-slate-100'>{contacts.map((contact) => <tr key={contact.id} className='hover:bg-slate-50/70'><Td><div className='flex items-center gap-2'><span className='flex size-8 items-center justify-center rounded-lg bg-blue-50 font-semibold text-blue-700'>{contact.name.slice(0, 1)}</span><span className='font-medium text-slate-900'>{contact.name}</span>{contact.isPrimary && <span className='rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700'>主要联系人</span>}</div></Td><Td>{contact.customerName}</Td><Td>{contact.title || '-'}</Td><Td>{contact.phone || '-'}</Td><Td>{contact.email || '-'}</Td><Td className='text-right'><Button variant='ghost' size='sm' onClick={() => onEdit(contact)}>编辑</Button></Td></tr>)}</tbody></table></div> : <Empty title='还没有联系人' description='先创建客户，再为客户补充主要联系人和联系方式。' icon={ContactRound} />}
  </div>;
}

function ActivitiesPanel({ activities }: { activities: Activity[] }) {
  return <div className='rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'>
    {activities.length ? <div className='mx-auto max-w-4xl space-y-0'>{activities.map((activity, index) => <div key={activity.id} className='relative flex gap-4 pb-6 last:pb-0'>{index < activities.length - 1 && <span className='absolute bottom-0 left-[17px] top-9 w-px bg-slate-100' />}<span className='relative flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700'><MessageSquareText className='size-4' /></span><div className='min-w-0 flex-1 rounded-xl bg-slate-50/80 px-4 py-3'><div className='flex flex-wrap items-center gap-x-2 gap-y-1'><span className='font-semibold text-slate-900'>{activity.customerName}</span><span className='text-xs text-slate-400'>{activityLabels[activity.activityType] || activity.activityType}</span><span className='ml-auto text-xs text-slate-400'>{formatDateTime(activity.happenedAt)}</span></div><p className='mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600'>{activity.content}</p><div className='mt-2 flex flex-wrap gap-x-4 text-xs text-slate-400'><span>记录人：{activity.userName || '企业成员'}</span>{activity.contactName && <span>联系人：{activity.contactName}</span>}{activity.nextFollowUpAt && <span className='text-blue-700'>下次跟进：{formatDateTime(activity.nextFollowUpAt)}</span>}</div></div></div>)}</div> : <Empty title='还没有跟进记录' description='电话、拜访、微信沟通都可以留在客户时间线上。' icon={MessageSquareText} />}
  </div>;
}

function SalesOrdersPanel({ orders, canConfirm }: { orders: SalesOrder[]; canConfirm: boolean }) {
  return <div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'>
    {orders.length ? <div className='overflow-x-auto'><table className='w-full min-w-[920px] text-left text-sm'>
      <thead className='bg-slate-50/80 text-xs text-slate-500'><tr><Th>销售单号</Th><Th>客户</Th><Th>商品</Th><Th>业务日期</Th><Th className='text-right'>金额</Th><Th>状态</Th><Th className='text-right'>操作</Th></tr></thead>
      <tbody className='divide-y divide-slate-100'>{orders.map((order) => <tr key={order.id} className='align-top hover:bg-slate-50/70'>
        <Td><p className='font-mono font-medium text-slate-900'>{order.orderNo}</p>{order.remark && <p className='mt-1 max-w-48 truncate text-xs text-slate-400'>{order.remark}</p>}</Td>
        <Td><p className='font-medium text-slate-800'>{order.customerName}</p></Td>
        <Td><div className='space-y-1'>{order.lines.slice(0, 3).map((line) => <p key={line.id} className='text-xs text-slate-600'>{line.itemName}{line.variant ? ` · ${line.variant}` : ''} × {line.quantity}{line.unit}</p>)}{order.lines.length > 3 && <p className='text-xs text-slate-400'>另有 {order.lines.length - 3} 项</p>}</div></Td>
        <Td>{formatDate(order.businessDate)}</Td>
        <Td className='text-right font-semibold text-slate-900'>{formatMoney(order.totalAmountCents)}</Td>
        <Td>{order.status === 'confirmed'
          ? <span className='inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700'>已确认出库</span>
          : order.status === 'cancelled'
            ? <span className='inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600'>已取消</span>
            : <span className='inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700'>草稿</span>}</Td>
        <Td className='text-right'>{order.status === 'draft'
          ? canConfirm
            ? <ConfirmSalesOrderButton order={order} />
            : <span className='text-xs text-slate-400'>等待仓库管理员确认</span>
          : order.inventoryDocumentId
            ? <a href={`/dashboard/inventory?view=documents&document=${order.inventoryDocumentId}`} className='text-sm font-medium text-blue-600 hover:text-blue-700'>{order.status === 'cancelled' ? '查看撤销记录' : '查看出库单'}</a>
            : '-'}</Td>
      </tr>)}</tbody>
    </table></div> : <Empty title='还没有销售单' description='创建销售单草稿，确认后系统会自动扣减库存并生成库存台账。' icon={ShoppingBag} />}
  </div>;
}

function ConfirmSalesOrderButton({ order }: { order: SalesOrder }) {
  const [state, action, pending] = useActionState<CrmActionState, FormData>(confirmSalesOrderAction, {});
  return <form action={action} className='inline-flex flex-col items-end gap-1'><input type='hidden' name='orderId' value={order.id} /><Button type='submit' size='sm' disabled={pending} onClick={(event) => { if (!window.confirm(`确认销售单《${order.orderNo}》并扣减库存？`)) event.preventDefault(); }}>{pending ? '确认中...' : '确认出库'}</Button>{state.error && <span className='max-w-56 text-xs text-red-600'>{state.error}</span>}{state.success && <span className='text-xs text-emerald-700'>{state.success}</span>}</form>;
}

function SalesOrderForm({ customers, products, onDone }: { customers: Customer[]; products: Product[]; onDone: () => void }) {
  const [state, action, pending] = useActionState<CrmActionState, FormData>(saveSalesOrder, {});
  const [lines, setLines] = useState([{ itemId: '', quantity: '1', unitPriceYuan: '' }]);
  const [businessDate, setBusinessDate] = useState('');
  useEffect(() => setBusinessDate(new Date().toISOString().slice(0, 10)), []);
  useCloseOnSuccess(state, onDone);
  const serializedLines = JSON.stringify(lines.filter((line) => line.itemId).map((line) => ({ itemId: Number(line.itemId), quantity: Number(line.quantity), unitPriceCents: Math.round(Number(line.unitPriceYuan || 0) * 100) })));
  const total = lines.reduce((sum, line) => sum + Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.unitPriceYuan) || 0), 0);
  function updateLine(index: number, field: 'itemId' | 'quantity' | 'unitPriceYuan', value: string) { setLines((current) => current.map((line, currentIndex) => currentIndex === index ? { ...line, [field]: value } : line)); }
  return <form action={action}><DialogHeader><DialogTitle>新建销售单</DialogTitle><DialogDescription>先保存为草稿；确认出库后才会扣减库存并生成正式库存单据。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='lines' value={serializedLines} /><Field label='销售单号' required><Input name='orderNo' placeholder='例如 SO-20260813-001' required /></Field><Field label='业务日期' required><Input name='businessDate' type='date' value={businessDate} onChange={(event) => setBusinessDate(event.target.value)} required /></Field><Field label='客户' required className='sm:col-span-2'><select name='customerId' defaultValue='' className={selectClass} required><option value='' disabled>选择 CRM 客户</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field></div><div className='mt-5 border-t border-slate-100 pt-5'><div className='flex items-center justify-between'><div><p className='font-semibold text-slate-900'>商品明细</p><p className='mt-1 text-xs text-slate-500'>库存数量会在确认销售单时再次校验。</p></div><Button type='button' variant='outline' size='sm' onClick={() => setLines((current) => [...current, { itemId: '', quantity: '1', unitPriceYuan: '' }])}><Plus />添加商品</Button></div><div className='mt-3 space-y-3'>{lines.map((line, index) => { const product = products.find((item) => String(item.id) === line.itemId); return <div key={index} className='grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-[minmax(0,1fr)_100px_120px_36px]'><Field label='商品' required><select value={line.itemId} onChange={(event) => updateLine(index, 'itemId', event.target.value)} className={selectClass} required><option value='' disabled>选择库存商品</option>{products.map((item) => <option key={item.id} value={item.id}>{item.name}{item.variant ? ` · ${item.variant}` : ''}（库存 {item.stock}{item.unit}）</option>)}</select></Field><Field label={`数量${product ? `（${product.unit}）` : ''}`} required><Input value={line.quantity} onChange={(event) => updateLine(index, 'quantity', event.target.value)} type='number' min='1' step='1' required /></Field><Field label='单价（元）' required><Input value={line.unitPriceYuan} onChange={(event) => updateLine(index, 'unitPriceYuan', event.target.value)} type='number' min='0' step='0.01' required /></Field><button type='button' aria-label='删除商品行' className='mt-6 flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 disabled:opacity-40' disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, currentIndex) => currentIndex !== index))}><Trash2 className='size-4' /></button></div>; })}</div><div className='mt-4 flex justify-end text-sm'><span className='text-slate-500'>销售金额合计：</span><strong className='ml-2 text-lg text-slate-950'>{formatMoney(Math.round(total * 100))}</strong></div></div><Field label='备注' className='mt-4'><textarea name='remark' rows={3} className={textareaClass} placeholder='交付方式、客户要求或其他说明' /></Field>{!customers.length && <FormMessage error>请先创建客户，再创建销售单。</FormMessage>}{!products.length && <FormMessage error>请先在库存模块添加商品。</FormMessage>}{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending || !customers.length || !products.length}>{pending ? '保存中...' : '保存草稿'}</Button></DialogFooter></form>;
}

function CrmSettingsPanel({ memberCount }: { memberCount: number }) {
  return <div className='grid gap-4 lg:grid-cols-2'>
    <section className='rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'><h3 className='font-semibold text-slate-900'>客户阶段</h3><p className='mt-1 text-sm text-slate-500'>第一版采用固定且易理解的客户生命周期。</p><div className='mt-5 grid gap-3 sm:grid-cols-2'>{Object.entries(stageLabels).map(([key, label], index) => <div key={key} className='flex items-center gap-3 rounded-xl bg-slate-50 p-3'><span className='flex size-7 items-center justify-center rounded-full bg-white text-xs font-semibold text-blue-700 shadow-sm'>{index + 1}</span><span className='text-sm font-medium text-slate-700'>{label}</span></div>)}</div></section>
    <section className='rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'><h3 className='font-semibold text-slate-900'>负责人范围</h3><p className='mt-1 text-sm text-slate-500'>客户负责人从当前企业成员中选择，数据不会跨企业出现。</p><div className='mt-5 flex items-center gap-4 rounded-xl bg-blue-50 p-4'><span className='flex size-11 items-center justify-center rounded-xl bg-white text-blue-700'><CircleUserRound className='size-5' /></span><div><p className='text-2xl font-semibold text-slate-950'>{memberCount}</p><p className='text-sm text-slate-500'>位成员可被设为负责人</p></div></div></section>
  </div>;
}

function CustomerForm({ customer, members, onDone }: { customer: Customer | null; members: Member[]; onDone: () => void }) {
  const [state, action, pending] = useActionState<CrmActionState, FormData>(saveCustomer, {});
  const [archiveState, archiveAction, archivePending] = useActionState<CrmActionState, FormData>(archiveCustomer, {});
  useCloseOnSuccess(state, onDone); useCloseOnSuccess(archiveState, onDone);
  return <form action={action}><DialogHeader><DialogTitle>{customer ? '编辑客户' : '新增客户'}</DialogTitle><DialogDescription>客户档案属于当前企业，联系人和跟进记录将关联到这里。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='id' value={customer?.id || ''} /><Field label='客户名称' required className='sm:col-span-2'><Input name='name' defaultValue={customer?.name || ''} placeholder='例如 企鹅贸易有限公司' required /></Field><Field label='客户类型' required><select name='customerType' defaultValue={customer?.customerType || 'company'} className={selectClass}><option value='company'>企业客户</option><option value='individual'>个人客户</option></select></Field><Field label='客户阶段' required><select name='stage' defaultValue={customer?.stage || 'lead'} className={selectClass}>{Object.entries(stageLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></Field><Field label='获客来源'><select name='source' defaultValue={customer?.source || 'manual'} className={selectClass}>{Object.entries(sourceLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></Field><Field label='所属行业'><Input name='industry' defaultValue={customer?.industry || ''} placeholder='例如 服装零售' /></Field><Field label='负责人'><select name='ownerId' defaultValue={customer?.ownerId || ''} className={selectClass}><option value=''>暂不分配</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></Field><Field label='下次跟进日期'><Input name='nextFollowUpAt' type='date' defaultValue={toDateInput(customer?.nextFollowUpAt)} /></Field><Field label='备注' className='sm:col-span-2'><textarea name='notes' defaultValue={customer?.notes || ''} rows={3} placeholder='补充客户背景、需求或合作信息' className={textareaClass} /></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}{archiveState.error && <FormMessage error>{archiveState.error}</FormMessage>}</DialogBody><DialogFooter className='justify-between'>{customer ? <button formAction={archiveAction} name='id' value={customer.id} disabled={archivePending || pending} className='text-sm font-medium text-red-600 hover:text-red-700'>归档客户</button> : <span />}<div className='flex gap-3'><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存客户'}</Button></div></DialogFooter></form>;
}

function ContactForm({ contact, customers, onDone }: { contact: Contact | null; customers: Customer[]; onDone: () => void }) {
  const [state, action, pending] = useActionState<CrmActionState, FormData>(saveContact, {}); useCloseOnSuccess(state, onDone);
  return <form action={action}><DialogHeader><DialogTitle>{contact ? '编辑联系人' : '新增联系人'}</DialogTitle><DialogDescription>一个客户可以有多个联系人，并指定一位主要联系人。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='id' value={contact?.id || ''} /><Field label='所属客户' required className='sm:col-span-2'><select name='customerId' defaultValue={contact?.customerId || ''} className={selectClass} required><option value='' disabled>选择客户</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field><Field label='姓名' required><Input name='name' defaultValue={contact?.name || ''} required /></Field><Field label='职务'><Input name='title' defaultValue={contact?.title || ''} placeholder='例如 采购负责人' /></Field><Field label='手机号'><Input name='phone' defaultValue={contact?.phone || ''} inputMode='tel' /></Field><Field label='邮箱'><Input name='email' defaultValue={contact?.email || ''} type='email' /></Field><label className='flex items-center gap-2 text-sm text-slate-600 sm:col-span-2'><input type='checkbox' name='isPrimary' defaultChecked={contact?.isPrimary} className='size-4 rounded border-slate-300 text-blue-600' />设为该客户的主要联系人</label></div>{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存联系人'}</Button></DialogFooter></form>;
}

function ActivityForm({ customers, contacts, onDone }: { customers: Customer[]; contacts: Contact[]; onDone: () => void }) {
  const [state, action, pending] = useActionState<CrmActionState, FormData>(createActivity, {}); const [customerId, setCustomerId] = useState(''); useCloseOnSuccess(state, onDone);
  const customerContacts = contacts.filter((contact) => String(contact.customerId) === customerId);
  return <form action={action}><DialogHeader><DialogTitle>记录客户跟进</DialogTitle><DialogDescription>保存后会同步更新客户的最近联系和下次跟进时间。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><Field label='客户' required><select name='customerId' value={customerId} onChange={(event) => setCustomerId(event.target.value)} className={selectClass} required><option value='' disabled>选择客户</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field><Field label='联系人'><select name='contactId' className={selectClass} defaultValue=''><option value=''>不指定</option>{customerContacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}</select></Field><Field label='沟通方式' required><select name='activityType' className={selectClass} defaultValue='wechat'>{Object.entries(activityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='发生时间' required><Input name='happenedAt' type='datetime-local' defaultValue={toDateTimeInput(new Date().toISOString())} required /></Field><Field label='下次跟进'><Input name='nextFollowUpAt' type='datetime-local' /></Field><Field label='跟进内容' required className='sm:col-span-2'><textarea name='content' rows={4} className={textareaClass} placeholder='记录客户反馈、需求和下一步动作' required /></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存跟进'}</Button></DialogFooter></form>;
}

function useCloseOnSuccess(state: CrmActionState, onDone: () => void) { useEffect(() => { if (state.success) onDone(); }, [state.success, onDone]); }
function Metric({ label, value, icon: Icon, warn }: { label: string; value: number; icon: typeof Building2; warn?: boolean }) { return <div className='flex items-center gap-3 rounded-xl bg-white p-4 shadow-[var(--zx-shadow-card)]'><span className={`flex size-10 items-center justify-center rounded-xl ${warn ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'}`}><Icon className='size-4.5' /></span><div><p className='text-xs text-slate-500'>{label}</p><p className='mt-0.5 text-xl font-semibold text-slate-950'>{value}</p></div></div>; }
function Empty({ title, description, icon: Icon }: { title: string; description: string; icon: typeof Building2 }) { return <div className='flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center'><span className='flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400'><Icon className='size-5' /></span><p className='mt-4 font-medium text-slate-900'>{title}</p><p className='mt-1 max-w-md text-sm leading-6 text-slate-500'>{description}</p></div>; }
function Field({ label, required, className, children }: { label: string; required?: boolean; className?: string; children: React.ReactNode }) { return <label className={`grid gap-1.5 text-sm font-medium text-slate-700 ${className || ''}`}><span>{required && <span className='mr-1 text-red-500'>*</span>}{label}</span>{children}</label>; }
function FormMessage({ children, error }: { children: React.ReactNode; error?: boolean }) { return <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{children}</p>; }
function StatusBadge({ children }: { children: React.ReactNode }) { return <span className='inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700'>{children}</span>; }
function Th({ children, className }: { children: React.ReactNode; className?: string }) { return <th className={`px-4 py-3 font-medium ${className || ''}`}>{children}</th>; }
function Td({ children, className }: { children: React.ReactNode; className?: string }) { return <td className={`px-4 py-3.5 text-slate-600 ${className || ''}`}>{children}</td>; }
function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', year: 'numeric' }).format(new Date(value)) : '-'; }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value)); }
function formatMoney(value: number) { return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(value / 100); }
function endOfToday() { const date = new Date(); date.setHours(23, 59, 59, 999); return date; }
function toDateInput(value?: string | null) { return value ? new Date(value).toISOString().slice(0, 10) : ''; }
function toDateTimeInput(value?: string | null) { if (!value) return ''; const date = new Date(value); const offset = date.getTimezoneOffset(); return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16); }
const selectClass = 'h-10 w-full rounded-[10px] border border-input bg-white px-3 text-sm text-slate-700 outline-none transition-shadow focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15';
const textareaClass = 'w-full rounded-[10px] border border-input bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition-shadow placeholder:text-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15';
