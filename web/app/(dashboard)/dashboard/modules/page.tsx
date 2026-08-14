import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  getTeamMembershipForUser,
  getTeamModulesForUser,
} from '@/lib/db/queries';
import { moduleCatalog } from '@/lib/modules/registry';
import { setModuleEnabled } from './actions';
import { Boxes, BriefcaseBusiness, Layers3, Users } from 'lucide-react';
import { PageHeading } from '@/components/layout/page-heading';
import { Suspense } from 'react';

export default function ModulesPage() {
  return (
    <section className="zx-page">
      <PageHeading title="模块中心" description="按企业需要组合业务能力，启用后所有成员会在工作区看到对应入口。" icon={Layers3} />
      <Suspense fallback={<ModuleCards enabledIds={new Set()} loading />}>
        <ModulesData />
      </Suspense>
    </section>
  );
}

async function ModulesData() {
  const [teamModules, membership] = await Promise.all([
    getTeamModulesForUser(),
    getTeamMembershipForUser(),
  ]);
  const enabledIds = new Set(
    teamModules.filter((module) => module.enabled).map((module) => module.moduleId)
  );
  const canManageModules = membership?.role === 'owner';
  return <ModuleCards enabledIds={enabledIds} canManageModules={canManageModules} />;
}

function ModuleCards({ enabledIds, canManageModules = false, loading = false }: { enabledIds: Set<string>; canManageModules?: boolean; loading?: boolean }) {
  return (
    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {moduleCatalog.map((module) => {
          const enabled = enabledIds.has(module.id);
          const Icon = module.id === 'inventory' ? Boxes : module.id === 'crm' ? Users : BriefcaseBusiness;

          return (
            <Card key={module.id} className={`justify-between transition-colors ${enabled ? 'border-blue-200' : ''}`}>
              <CardHeader>
                <div className="mb-3 flex items-start justify-between gap-3"><span className={`flex size-10 items-center justify-center rounded-xl ${enabled ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}><Icon className="size-5" /></span>
                  <span
                    className={
                      loading
                        ? 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500'
                        : enabled
                        ? 'rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700'
                        : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500'
                    }
                  >
                    {loading ? '同步中' : enabled ? '已启用' : '未启用'}
                  </span>
                </div>
                <CardTitle className="text-base text-[#172033]">{module.name}</CardTitle>
                <CardDescription className="mt-1 leading-6">{module.description}</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Button type="button" variant="outline" disabled>读取配置</Button>
                ) : canManageModules ? (
                  <form action={setModuleEnabled}>
                    <input type="hidden" name="moduleId" value={module.id} />
                    <input type="hidden" name="enabled" value={String(!enabled)} />
                    <Button type="submit" variant={enabled ? 'outline' : 'default'}>
                      {enabled ? '停用模块' : '启用模块'}
                    </Button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    请联系团队所有者配置模块。
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
    </div>
  );
}
