import {
  Activity,
  Archive,
  Boxes,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ContactRound,
  FileUser,
  History,
  Layers3,
  LayoutDashboard,
  MessageSquareText,
  Package,
  PackageOpen,
  Settings,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
  Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeading } from '@/components/layout/page-heading';

type PreviewMeta = {
  title: string;
  description: string;
  icon: LucideIcon;
  tabs?: { label: string; icon: LucideIcon }[];
  kind: 'overview' | 'inventory' | 'crm' | 'recruiting' | 'activity' | 'modules' | 'settings';
};

const previews: Record<string, PreviewMeta> = {
  '/dashboard/workbench': {
    title: '工作台', description: '查看当前企业的业务模块和协作状态。', icon: LayoutDashboard, kind: 'overview',
  },
  '/dashboard/inventory': {
    title: '库存中心', description: '商品、单据、余额与台账共享同一套实时数据。', icon: Warehouse, kind: 'inventory',
    tabs: [
      { label: '库存概览', icon: Boxes }, { label: '商品库存', icon: Package },
      { label: '库存单据', icon: ClipboardList }, { label: '库存台账', icon: History }, { label: '仓库', icon: Warehouse },
    ],
  },
  '/dashboard/crm': {
    title: '客户管理', description: '把客户档案、联系人和每一次沟通集中在同一条关系链上。', icon: Users, kind: 'crm',
    tabs: [
      { label: '客户', icon: Building2 }, { label: '联系人', icon: ContactRound },
      { label: '跟进记录', icon: MessageSquareText }, { label: '设置', icon: Settings2 },
    ],
  },
  '/dashboard/recruiting': {
    title: '招聘管理', description: '从职位开放到面试录用，用一条清晰流程管理每位候选人。', icon: BriefcaseBusiness, kind: 'recruiting',
    tabs: [
      { label: '职位管理', icon: BriefcaseBusiness }, { label: '简历', icon: FileUser },
      { label: '面试', icon: CalendarDays }, { label: '设置', icon: Settings2 },
    ],
  },
  '/dashboard/activity': {
    title: '操作记录', description: '查看企业中谁在什么时间处理了哪些业务，所有关键操作都可以追溯。', icon: Activity, kind: 'activity',
    tabs: [{ label: '业务记录', icon: Activity }, { label: '系统记录', icon: Settings2 }],
  },
  '/dashboard/modules': {
    title: '模块中心', description: '按企业需要组合业务能力，启用后所有成员会在工作区看到对应入口。', icon: Layers3, kind: 'modules',
  },
  '/dashboard/settings': {
    title: '设置', description: '集中管理企业空间、成员权限、个人资料与账号安全。', icon: Settings, kind: 'settings',
    tabs: [{ label: '企业与权限', icon: Building2 }, { label: '个人资料', icon: UserRound }, { label: '账号安全', icon: ShieldCheck }],
  },
};

export function DashboardRoutePreview({ href }: { href: string }) {
  const path = href.split('?')[0];
  const meta = previews[path] || previews['/dashboard/workbench'];
  return (
    <section className='zx-page zx-route-preview' aria-label={`正在打开${meta.title}`}>
      <PageHeading title={meta.title} description={meta.description} icon={meta.icon} actions={<PreviewAction kind={meta.kind} />} />
      {meta.tabs && <PreviewTabs tabs={meta.tabs} />}
      <div className={meta.tabs ? 'mt-4' : 'mt-5'}>
        {meta.kind === 'inventory' ? <InventoryPreview /> :
          meta.kind === 'crm' ? <CrmPreview /> :
          meta.kind === 'recruiting' ? <RecruitingPreview /> :
          meta.kind === 'activity' ? <ActivityPreview /> :
          meta.kind === 'modules' ? <ModulesPreview /> :
          meta.kind === 'settings' ? <SettingsPreview /> : <WorkbenchPreview />}
      </div>
    </section>
  );
}

function PreviewAction({ kind }: { kind: PreviewMeta['kind'] }) {
  const label = kind === 'inventory' ? '识别进货单' : kind === 'crm' ? '新增客户' : kind === 'recruiting' ? '新增职位' : kind === 'overview' ? '管理模块' : null;
  if (!label) return null;
  return <span className='inline-flex h-10 items-center rounded-[10px] bg-blue-600 px-4 text-sm font-semibold text-white opacity-80'>{label}</span>;
}

function PreviewTabs({ tabs }: { tabs: { label: string; icon: LucideIcon }[] }) {
  return <div className='mt-5 inline-flex min-h-11 max-w-full items-center gap-1 overflow-hidden rounded-xl border border-border bg-white p-1 shadow-[0_1px_2px_rgba(23,32,51,.03)]'>
    {tabs.map((tab, index) => <span key={tab.label} className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium ${index === 0 ? 'bg-blue-50 text-blue-700 shadow-[inset_0_0_0_1px_rgba(23,100,244,.1)]' : 'text-muted-foreground'}`}><tab.icon className='size-4' />{tab.label}</span>)}
  </div>;
}

function InventoryPreview() {
  return <>
    <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
      <PreviewMetric label='商品种类' icon={Package} /><PreviewMetric label='库存总量' icon={Boxes} />
      <PreviewMetric label='低库存' icon={Archive} /><PreviewMetric label='启用仓库' icon={Warehouse} />
    </div>
    <div className='mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.55fr)]'>
      <PreviewPanel title='最近库存单据' rows={3} />
      <PreviewPanel title='库存预警' rows={3} compact />
    </div>
  </>;
}

function CrmPreview() {
  return <><div className='grid gap-3 sm:grid-cols-3'><PreviewMetric label='客户总数' icon={Building2} /><PreviewMetric label='持续跟进' icon={Users} /><PreviewMetric label='今日待跟进' icon={MessageSquareText} /></div><PreviewTable columns={['客户', '阶段', '联系人', '负责人', '最近联系', '下次跟进']} /></>;
}

function RecruitingPreview() {
  return <><div className='grid gap-3 sm:grid-cols-3'><PreviewMetric label='招聘中职位' icon={BriefcaseBusiness} /><PreviewMetric label='职位候选人' icon={Users} /><PreviewMetric label='已录用' icon={CheckCircle2} /></div><div className='mt-4 grid gap-px overflow-hidden rounded-xl bg-slate-100 shadow-[var(--zx-shadow-card)] sm:grid-cols-2 xl:grid-cols-3'>{[0,1,2].map((item) => <div key={item} className='h-44 bg-white p-5'><Skeleton className='size-10 rounded-xl' /><Skeleton className='mt-5 h-4 w-1/2' /><Skeleton className='mt-3 h-3 w-2/3' /><Skeleton className='mt-8 h-3 w-full' /></div>)}</div></>;
}

function ActivityPreview() { return <PreviewPanel title='企业业务记录' rows={4} />; }

function ModulesPreview() { return <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>{[PackageOpen, Users, BriefcaseBusiness].map((Icon, index) => <div key={index} className='rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'><span className='flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700'><Icon className='size-5' /></span><Skeleton className='mt-5 h-4 w-28' /><Skeleton className='mt-3 h-3 w-full' /><Skeleton className='mt-2 h-3 w-4/5' /><Skeleton className='mt-6 h-10 w-24 rounded-[10px]' /></div>)}</div>; }

function SettingsPreview() { return <><div className='h-36 rounded-xl bg-[#0a3874] p-5'><Skeleton className='h-5 w-40 bg-white/25' /><Skeleton className='mt-4 h-3 w-72 bg-white/15' /></div><div className='mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,.7fr)]'><PreviewPanel title='成员与权限' rows={3} /><PreviewPanel title='预设权限' rows={3} compact /></div></>; }

function WorkbenchPreview() { return <div className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]'><PreviewPanel title='我的工作区' rows={3} /><PreviewPanel title='企业概况' rows={2} compact /></div>; }

function PreviewMetric({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return <div className='flex items-center gap-3 rounded-xl bg-white p-4 shadow-[var(--zx-shadow-card)]'><span className='flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700'><Icon className='size-4.5' /></span><div><p className='text-xs text-slate-500'>{label}</p><Skeleton className='mt-2 h-5 w-12' /></div></div>;
}

function PreviewPanel({ title, rows, compact = false }: { title: string; rows: number; compact?: boolean }) {
  return <div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'><div className='border-b border-slate-100 px-5 py-4'><h2 className='font-semibold text-slate-900'>{title}</h2></div><div className={compact ? 'px-5' : ''}>{Array.from({ length: rows }).map((_, index) => <div key={index} className={`flex items-center gap-3 border-b border-slate-100 py-3.5 last:border-0 ${compact ? '' : 'px-5'}`}><Skeleton className='size-9 shrink-0 rounded-lg' /><div className='min-w-0 flex-1'><Skeleton className='h-3.5 w-1/3' /><Skeleton className='mt-2 h-3 w-2/3' /></div><Skeleton className='h-3 w-12' /></div>)}</div></div>;
}

function PreviewTable({ columns }: { columns: string[] }) {
  return <div className='mt-4 overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'><div className='flex border-b border-slate-100 p-4'><Skeleton className='h-10 w-80 rounded-[10px]' /></div><div className='grid bg-slate-50/80 px-4 py-3 text-xs text-slate-500' style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(110px,1fr))` }}>{columns.map((column) => <span key={column}>{column}</span>)}</div>{[0,1,2].map((row) => <div key={row} className='grid border-t border-slate-100 px-4 py-4' style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(110px,1fr))` }}>{columns.map((column, index) => <Skeleton key={column} className={`h-3 ${index === 0 ? 'w-3/4' : 'w-1/2'}`} />)}</div>)}</div>;
}

function Skeleton({ className = '' }: { className?: string }) { return <span className={`block animate-pulse bg-slate-100 ${className}`} />; }
