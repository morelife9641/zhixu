import { redirect } from 'next/navigation';
import { Boxes, ShieldCheck, Smartphone } from 'lucide-react';
import { getTeamForUser, getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { SetupForm } from './setup-form';

export default async function SetupPage() {
  const [user, team, membership] = await Promise.all([
    getUser(),
    getTeamForUser(),
    getTeamMembershipForUser(),
  ]);
  if (!user) redirect('/sign-in');
  if (team?.industryPreset) redirect('/dashboard/workbench');

  const canInitialize = !team || membership?.role === 'owner';
  const defaultName = team?.name?.includes('的工作区') ? '' : team?.name || '';

  return (
    <main className="min-h-[calc(100dvh-64px)] bg-background px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-border bg-white shadow-[0_20px_56px_rgba(23,32,51,.10)] lg:grid-cols-[0.78fr_1.22fr]">
        <aside className="bg-[#17233c] p-7 text-white sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">ZhiXu Setup</p>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">先认识你的企业，再搭工作台。</h1>
          <p className="mt-4 text-sm leading-7 text-slate-300">
            Web 和小程序共用同一个企业空间。这里选择的行业、分类与模块会立即同步到两端。
          </p>
          <div className="mt-10 space-y-5">
            {[
              [Boxes, '按行业初始化商品分类'],
              [Smartphone, 'Web 与小程序实时同步'],
              [ShieldCheck, '企业数据和成员权限隔离'],
            ].map(([Icon, text]) => (
              <div key={text as string} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white/8">
                  <Icon className="size-4 text-blue-300" />
                </span>
                {text as string}
              </div>
            ))}
          </div>
        </aside>
        <section className="p-6 sm:p-10 lg:p-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">企业初始化</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">创建你的企业空间</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">只需要完成一次，后续可在设置中查看和调整。</p>
          {canInitialize ? (
            <SetupForm defaultName={defaultName} />
          ) : (
            <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              当前企业尚未初始化，请联系企业所有者完成设置。
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
