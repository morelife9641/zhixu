import Link from 'next/link';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { ZhixuMark } from '@/components/brand/zhixu-mark';
import { getUser } from '@/lib/db/queries';
import { DashboardUserMenu } from '@/components/layout/dashboard-user-menu';

async function Header() {
  const user = await getUser();
  return (
    <header className="sticky top-0 z-50 h-16 border-b border-border bg-white/95 backdrop-blur-sm">
      <div className="flex h-full w-full items-center justify-between px-4 sm:px-5">
        <Link href="/dashboard/workbench" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-blue-500/20">
          <ZhixuMark />
          <div>
            <span className="block text-base font-semibold leading-none tracking-[0.08em] text-[#172033]">织序</span>
            <span className="mt-1 hidden text-[10px] font-medium leading-none text-[#929bad] sm:block">业务有序，协作有迹</span>
          </div>
        </Link>
        <div className="flex items-center space-x-4">
          <Suspense fallback={<div className="h-9" />}>
            <DashboardUserMenu user={user ? { id: user.id, name: user.name, phone: user.phone, email: user.email } : null} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex min-h-screen flex-col bg-background">
      <Header />
      {children}
    </section>
  );
}
