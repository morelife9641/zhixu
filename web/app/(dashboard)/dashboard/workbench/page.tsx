import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Layers3,
  LayoutDashboard,
  PackageOpen,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import {
  getEnabledModuleIdsForUser,
  getTeamMemberCountForUser,
} from '@/lib/db/queries';
import { moduleCatalog } from '@/lib/modules/registry';
import { PageHeading } from '@/components/layout/page-heading';

export default async function WorkbenchPage() {
  const [memberCount, enabledModuleIds] = await Promise.all([
    getTeamMemberCountForUser(),
    getEnabledModuleIdsForUser(),
  ]);
  const enabledModules = moduleCatalog.filter((module) =>
    enabledModuleIds.includes(module.id)
  );

  return (
    <section className="zx-page">
      <PageHeading
        title="工作台"
        description="查看当前企业的业务模块和协作状态。"
        icon={LayoutDashboard}
        actions={<Button asChild><Link href="/dashboard/modules"><Layers3 />管理模块</Link></Button>}
      />
      <WorkbenchContent enabledModules={enabledModules} memberCount={memberCount} />
    </section>
  );
}

function WorkbenchContent({
  enabledModules,
  memberCount,
  loading = false,
}: {
  enabledModules: (typeof moduleCatalog)[number][];
  memberCount: number;
  loading?: boolean;
}) {
  return (
    <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="gap-0 py-0">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#172033]">我的工作区</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">进入已启用的业务模块</p>
            </div>
            <Link href="/dashboard/modules" className="text-sm font-medium text-blue-600 hover:text-blue-700">查看全部</Link>
          </div>

          {loading ? (
            <CardContent className="flex min-h-20 items-center gap-3 py-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Sparkles className="size-5" /></span>
              <div><p className="font-medium text-slate-900">正在同步业务模块</p><p className="mt-1 text-sm text-muted-foreground">模块配置返回后会在这里更新。</p></div>
            </CardContent>
          ) : enabledModules.length > 0 ? (
            <div className="divide-y divide-border">
              {enabledModules.map((module) => (
                <Link
                  key={module.id}
                  href={module.href}
                  className="group flex min-h-20 items-center gap-3 px-5 py-4 outline-none transition-colors hover:bg-blue-50/45 focus-visible:bg-blue-50/45"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Sparkles className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#172033]">{module.name}</p>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{module.description}</p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-[#929bad] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-blue-600" />
                </Link>
              ))}
            </div>
          ) : (
            <CardContent className="flex items-center justify-between gap-4 py-6">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><PackageOpen className="size-5" /></span>
                <div><p className="font-medium text-slate-950">还没有启用业务模块</p><p className="mt-1 text-sm text-muted-foreground">从库存、客户或招聘中选择一个。</p></div>
              </div>
              <Button asChild variant="outline"><Link href="/dashboard/modules">前往模块中心</Link></Button>
            </CardContent>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="gap-0 py-0">
            <div className="border-b border-border px-5 py-4"><h2 className="font-semibold text-[#172033]">企业概况</h2></div>
            <div className="grid grid-cols-2 divide-x divide-border px-1 py-4">
              <div className="px-4"><p className="zx-data-number text-xl font-semibold text-[#172033]">{enabledModules.length}</p><p className="mt-1 text-xs text-muted-foreground">业务模块</p></div>
              <div className="px-4"><p className="zx-data-number text-xl font-semibold text-[#172033]">{memberCount}</p><p className="mt-1 text-xs text-muted-foreground">协作成员</p></div>
            </div>
            <div className="flex items-center gap-3 border-t border-border px-5 py-3.5">
              <CheckCircle2 className="size-4 text-emerald-600" />
              <div><p className="text-sm font-medium text-[#172033]">{loading ? '正在连接企业空间' : '企业空间运行正常'}</p><p className="mt-0.5 text-xs text-muted-foreground">数据按企业边界隔离</p></div>
            </div>
          </Card>
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs leading-5 text-[#526078]">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-blue-600" />
            小程序与 Web 管理端使用同一套业务数据，操作完成后自动同步。
          </div>
        </div>
    </div>
  );
}
