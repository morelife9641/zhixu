'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Archive,
  Briefcase,
  Building2,
  ChevronRight,
  LayoutDashboard,
  Menu,
  PackageOpen,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardRoutePreview } from '@/components/layout/dashboard-route-preview';
import type { ModuleId } from '@/lib/modules/registry';

const moduleNavItems = [
  { id: 'inventory' as const, href: '/dashboard/inventory', icon: Archive, label: '库存管理' },
  { id: 'crm' as const, href: '/dashboard/crm', icon: Users, label: '客户管理' },
  { id: 'recruiting' as const, href: '/dashboard/recruiting', icon: Briefcase, label: '招聘管理' },
];

export function DashboardShell({ children, teamName, initialModuleIds }: { children: React.ReactNode; teamName: string; initialModuleIds: ModuleId[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const prefetchedRoutes = useRef(new Set<string>());
  const prefetchTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const navItems = [
    { href: '/dashboard/workbench', icon: LayoutDashboard, label: '工作台' },
    ...moduleNavItems.filter((item) => initialModuleIds.includes(item.id)),
    { href: '/dashboard/activity', icon: Activity, label: '操作记录' },
    { href: '/dashboard/modules', icon: PackageOpen, label: '模块中心' },
    { href: '/dashboard/settings', icon: Settings, label: '设置' },
  ];

  useLayoutEffect(() => {
    if (!pendingHref) return;
    const targetPath = pendingHref.split('?')[0];
    const targetHasCommitted = pathname === targetPath || pathname.startsWith(`${targetPath}/`);
    if (targetHasCommitted) {
      setPendingHref(null);
    }
  }, [pathname, pendingHref]);

  useEffect(() => () => {
    prefetchTimers.current.forEach((timer) => clearTimeout(timer));
    prefetchTimers.current.clear();
  }, []);

  function schedulePrefetch(href: string) {
    if (href === pathname || prefetchedRoutes.current.has(href) || prefetchTimers.current.has(href)) return;
    const timer = setTimeout(() => {
      prefetchTimers.current.delete(href);
      prefetchedRoutes.current.add(href);
      router.prefetch(href);
    }, 60);
    prefetchTimers.current.set(href, timer);
  }

  function cancelPrefetch(href: string) {
    const timer = prefetchTimers.current.get(href);
    if (!timer) return;
    clearTimeout(timer);
    prefetchTimers.current.delete(href);
  }

  function showRoutePreview(href: string) {
    setPendingHref(href);
  }

  const visiblePathname = pendingHref || pathname;
  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) =>
      visiblePathname === item.href ||
      (item.href !== '/dashboard/workbench' && visiblePathname.startsWith(`${item.href}/`))
    )
  );

  return (
    <div className="flex min-h-[calc(100dvh-64px)] w-full flex-col bg-background">
      <div className="flex h-14 items-center justify-between border-b border-border bg-white px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[#172033]"><Building2 className="size-4 text-blue-600" /><span className="truncate">{teamName}</span></div>
        <Button size="icon" variant="ghost" onClick={() => setIsSidebarOpen((open) => !open)}>
          {isSidebarOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          <span className="sr-only">打开导航</span>
        </Button>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        {pendingHref && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-blue-100" aria-hidden="true">
            <span className="block h-full w-1/3 animate-[zx-route-progress_900ms_ease-in-out_infinite] bg-blue-600" />
          </div>
        )}
        {isSidebarOpen && <button type="button" aria-label="关闭导航" className="absolute inset-0 z-30 bg-slate-950/25 backdrop-blur-[1px] lg:hidden" onClick={() => setIsSidebarOpen(false)} />}
        <aside
          className={`absolute inset-y-0 left-0 z-40 flex w-[var(--zx-sidebar-width)] transform flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-out lg:relative lg:translate-x-0 ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="shrink-0 border-b border-sidebar-border px-4 py-4">
            <p className="text-xs font-medium text-[#929bad]">当前企业</p>
            <div className="mt-2 flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-white p-2.5 shadow-[0_1px_2px_rgba(23,32,51,.03)]">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-semibold text-blue-700">{teamName.slice(0, 1)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#3b465b]">{teamName}</span>
              <ChevronRight className="size-3.5 text-[#929bad]" />
            </div>
          </div>
          <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
            <p className="mb-2 px-3 text-xs font-medium text-[#929bad]">工作区</p>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-10 w-full rounded-[10px] bg-sidebar-accent transition-transform duration-200 ease-[var(--zx-ease)] will-change-transform before:absolute before:bottom-2.5 before:left-0 before:top-2.5 before:w-0.5 before:rounded-full before:bg-blue-600"
                style={{ transform: `translate3d(0, ${activeIndex * 44}px, 0)` }}
              />
              {navItems.map((item) => {
                const active = visiblePathname === item.href || (item.href !== '/dashboard/workbench' && visiblePathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    aria-current={active ? 'page' : undefined}
                    className={`relative z-10 mb-1 flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-blue-500/20 ${active ? 'text-sidebar-accent-foreground' : 'text-sidebar-foreground hover:bg-slate-100/80 hover:text-[#172033]'}`}
                    onPointerEnter={() => schedulePrefetch(item.href)}
                    onPointerLeave={() => cancelPrefetch(item.href)}
                    onFocus={() => schedulePrefetch(item.href)}
                    onBlur={() => cancelPrefetch(item.href)}
                    onPointerDown={() => {
                      if (!active) showRoutePreview(item.href);
                    }}
                    onClick={(event) => {
                      if (!active) {
                        event.preventDefault();
                        flushSync(() => showRoutePreview(item.href));
                        router.push(item.href);
                      }
                      setIsSidebarOpen(false);
                    }}
                  >
                    <item.icon className={`size-4 transition-colors duration-150 ${active ? 'text-blue-600' : 'text-[#7b879a]'}`} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </aside>
        <main id="main-content" className="min-w-0 flex-1 overflow-y-auto bg-background">
          {pendingHref ? <DashboardRoutePreview href={pendingHref} /> : children}
        </main>
      </div>
    </div>
  );
}
