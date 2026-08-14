import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  BriefcaseBusiness,
  CalendarDays,
  ContactRound,
  FileUser,
  FileSpreadsheet,
  MessageSquareText,
  PackagePlus,
  ReceiptText,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { ActivityType } from '@/lib/db/schema';
import { getActivityLogs } from '@/lib/db/queries';
import { sanitizeInventoryActivityDetail } from '@/lib/inventory/presentation';
import { ActivityTabs } from '@/components/activity/activity-tabs';
import { PageHeading } from '@/components/layout/page-heading';
import { Suspense } from 'react';

const businessActions = new Set<string>([
  ActivityType.CREATE_INVENTORY_ITEM,
  ActivityType.UPDATE_INVENTORY_ITEM,
  ActivityType.DELETE_INVENTORY_ITEM,
  ActivityType.INVENTORY_IN,
  ActivityType.INVENTORY_OUT,
  ActivityType.RECORD_SALE,
  ActivityType.IMPORT_INVENTORY,
  ActivityType.OCR_IMPORT_INVENTORY,
  ActivityType.CREATE_INVENTORY_CATEGORY,
  ActivityType.UPDATE_INVENTORY_CATEGORY,
  ActivityType.CREATE_CRM_CUSTOMER,
  ActivityType.UPDATE_CRM_CUSTOMER,
  ActivityType.ARCHIVE_CRM_CUSTOMER,
  ActivityType.CREATE_CRM_CONTACT,
  ActivityType.UPDATE_CRM_CONTACT,
  ActivityType.CREATE_CRM_ACTIVITY,
  ActivityType.CREATE_SALES_ORDER,
  ActivityType.CONFIRM_SALES_ORDER,
  ActivityType.CREATE_RECRUITING_POSITION,
  ActivityType.UPDATE_RECRUITING_POSITION,
  ActivityType.CREATE_RECRUITING_CANDIDATE,
  ActivityType.UPDATE_RECRUITING_CANDIDATE,
  ActivityType.CREATE_RECRUITING_INTERVIEW,
  ActivityType.UPDATE_RECRUITING_INTERVIEW,
  ActivityType.UPDATE_RECRUITING_SETTINGS,
]);

const businessPresentation: Partial<Record<ActivityType, { verb: string; icon: LucideIcon; tone: string }>> = {
  [ActivityType.CREATE_INVENTORY_ITEM]: { verb: '新增了商品', icon: PackagePlus, tone: 'bg-emerald-100 text-emerald-700' },
  [ActivityType.UPDATE_INVENTORY_ITEM]: { verb: '编辑了商品', icon: Boxes, tone: 'bg-sky-100 text-sky-700' },
  [ActivityType.DELETE_INVENTORY_ITEM]: { verb: '删除了商品', icon: Boxes, tone: 'bg-rose-100 text-rose-700' },
  [ActivityType.INVENTORY_IN]: { verb: '入库了', icon: ArrowDownToLine, tone: 'bg-emerald-100 text-emerald-700' },
  [ActivityType.INVENTORY_OUT]: { verb: '出库了', icon: ArrowUpFromLine, tone: 'bg-amber-100 text-amber-700' },
  [ActivityType.RECORD_SALE]: { verb: '销售了', icon: ShoppingBag, tone: 'bg-violet-100 text-violet-700' },
  [ActivityType.IMPORT_INVENTORY]: { verb: '批量导入了库存', icon: FileSpreadsheet, tone: 'bg-cyan-100 text-cyan-700' },
  [ActivityType.OCR_IMPORT_INVENTORY]: { verb: '识别并入库了', icon: ReceiptText, tone: 'bg-teal-100 text-teal-700' },
  [ActivityType.CREATE_INVENTORY_CATEGORY]: { verb: '新增了分类', icon: Tags, tone: 'bg-indigo-100 text-indigo-700' },
  [ActivityType.UPDATE_INVENTORY_CATEGORY]: { verb: '编辑了分类', icon: Tags, tone: 'bg-indigo-100 text-indigo-700' },
  [ActivityType.CREATE_CRM_CUSTOMER]: { verb: '新增了客户', icon: Users, tone: 'bg-blue-100 text-blue-700' },
  [ActivityType.UPDATE_CRM_CUSTOMER]: { verb: '更新了客户', icon: Users, tone: 'bg-blue-100 text-blue-700' },
  [ActivityType.ARCHIVE_CRM_CUSTOMER]: { verb: '归档了客户', icon: Users, tone: 'bg-slate-100 text-slate-600' },
  [ActivityType.CREATE_CRM_CONTACT]: { verb: '新增了联系人', icon: ContactRound, tone: 'bg-cyan-100 text-cyan-700' },
  [ActivityType.UPDATE_CRM_CONTACT]: { verb: '更新了联系人', icon: ContactRound, tone: 'bg-cyan-100 text-cyan-700' },
  [ActivityType.CREATE_CRM_ACTIVITY]: { verb: '记录了客户跟进', icon: MessageSquareText, tone: 'bg-violet-100 text-violet-700' },
  [ActivityType.CREATE_SALES_ORDER]: { verb: '创建了销售单', icon: ShoppingBag, tone: 'bg-blue-100 text-blue-700' },
  [ActivityType.CONFIRM_SALES_ORDER]: { verb: '确认并出库了销售单', icon: ArrowUpFromLine, tone: 'bg-emerald-100 text-emerald-700' },
  [ActivityType.CREATE_RECRUITING_POSITION]: { verb: '创建了招聘职位', icon: BriefcaseBusiness, tone: 'bg-blue-100 text-blue-700' },
  [ActivityType.UPDATE_RECRUITING_POSITION]: { verb: '更新了招聘职位', icon: BriefcaseBusiness, tone: 'bg-blue-100 text-blue-700' },
  [ActivityType.CREATE_RECRUITING_CANDIDATE]: { verb: '添加了候选人', icon: FileUser, tone: 'bg-indigo-100 text-indigo-700' },
  [ActivityType.UPDATE_RECRUITING_CANDIDATE]: { verb: '更新了候选人', icon: FileUser, tone: 'bg-indigo-100 text-indigo-700' },
  [ActivityType.CREATE_RECRUITING_INTERVIEW]: { verb: '安排了面试', icon: CalendarDays, tone: 'bg-emerald-100 text-emerald-700' },
  [ActivityType.UPDATE_RECRUITING_INTERVIEW]: { verb: '更新了面试', icon: CalendarDays, tone: 'bg-emerald-100 text-emerald-700' },
  [ActivityType.UPDATE_RECRUITING_SETTINGS]: { verb: '更新了招聘设置', icon: Settings, tone: 'bg-slate-100 text-slate-600' },
};

const systemVerbs: Partial<Record<ActivityType, string>> = {
  [ActivityType.SIGN_UP]: '注册了账号',
  [ActivityType.SIGN_IN]: '登录了系统',
  [ActivityType.SIGN_OUT]: '退出了登录',
  [ActivityType.UPDATE_PASSWORD]: '修改了密码',
  [ActivityType.DELETE_ACCOUNT]: '删除了账号',
  [ActivityType.UPDATE_ACCOUNT]: '更新了个人资料',
  [ActivityType.CREATE_TEAM]: '创建了企业',
  [ActivityType.UPDATE_TEAM_PROFILE]: '完成了企业初始化',
  [ActivityType.REMOVE_TEAM_MEMBER]: '移除了企业成员',
  [ActivityType.INVITE_TEAM_MEMBER]: '创建了成员邀请',
  [ActivityType.ACCEPT_INVITATION]: '加入了企业',
  [ActivityType.UPDATE_MEMBER_ROLE]: '调整了成员权限',
};

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export default function ActivityPage() {
  return (
    <section className="zx-page">
      <PageHeading title="操作记录" description="查看企业中谁在什么时间处理了哪些业务，所有关键操作都可以追溯。" icon={Activity} />
      <Suspense fallback={<ActivityPending />}>
        <ActivityData />
      </Suspense>
    </section>
  );
}

async function ActivityData() {
  const logs = await getActivityLogs();
  const businessLogs = logs.filter((log) => businessActions.has(log.action));
  const systemLogs = logs.filter((log) => !businessActions.has(log.action));

  return (
    <ActivityTabs
      businessCount={businessLogs.length}
      systemCount={systemLogs.length}
      business={<ActivityList logs={businessLogs} emptyType="业务" />}
      system={<ActivityList logs={systemLogs} emptyType="系统" />}
    />
  );
}

function ActivityPending() {
  const pending = (
    <Card className="overflow-hidden py-0">
      <CardContent className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
        <Activity className="size-10 text-blue-200" />
        <p className="mt-3 font-medium text-slate-800">正在同步操作记录</p>
        <p className="mt-1 text-sm text-slate-500">页面结构已就绪，数据返回后会自动更新。</p>
      </CardContent>
    </Card>
  );
  return <ActivityTabs businessCount={0} systemCount={0} business={pending} system={pending} />;
}

function ActivityList({ logs, emptyType }: { logs: Awaited<ReturnType<typeof getActivityLogs>>; emptyType: '业务' | '系统' }) {
  return (
        <Card className="overflow-hidden py-0">
          <CardContent className="p-0">
            {logs.length ? (
              <div className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const actor = log.userName || log.userPhone || '系统';
                  const presentation = businessPresentation[log.action as ActivityType];
                  const Icon = presentation?.icon || Settings;
                  const verb = presentation?.verb || systemVerbs[log.action as ActivityType] || log.action;
                  const detail = sanitizeInventoryActivityDetail(log.detail);
                  return (
                    <div key={log.id} className="flex gap-4 px-5 py-5 sm:px-6">
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${presentation?.tone || 'bg-slate-100 text-slate-600'}`}>
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-6 text-slate-900">
                          <span className="font-semibold">{actor}</span>{verb}
                          {detail ? <span className="text-slate-700">：{detail}</span> : null}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {log.source === 'mini_program' ? '微信小程序' : 'Web 管理端'} · {formatTime(new Date(log.timestamp))}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
                {emptyType === '业务' ? <Activity className="size-11 text-slate-300" /> : <AlertCircle className="size-11 text-slate-300" />}
                <p className="mt-4 font-medium text-slate-900">暂无{emptyType}记录</p>
                <p className="mt-2 text-sm text-slate-500">新的操作发生后会自动显示在这里。</p>
              </div>
            )}
          </CardContent>
        </Card>
  );
}
