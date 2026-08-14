'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Home, LogOut, Settings } from 'lucide-react';
import { signOut } from '@/app/(login)/actions';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

type HeaderUser = { id: number; name: string | null; phone: string | null; email: string };

export function DashboardUserMenu({ user }: { user: HeaderUser | null }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const router = useRouter();

  useEffect(() => setIsMounted(true), []);

  if (!isMounted) return <div className='size-9 rounded-full bg-slate-100' aria-hidden='true' />;

  if (!user) {
    return <div className='flex items-center gap-2'><Button asChild variant='ghost'><Link href='/sign-in'>登录</Link></Button><Button asChild><Link href='/sign-up'>注册</Link></Button></div>;
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/');
    router.refresh();
  }

  const displayName = user.name || user.phone || '我的账号';
  return (
    <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DropdownMenuTrigger asChild>
        <button type='button' className='flex h-10 items-center gap-2 rounded-[10px] px-1.5 pr-2 text-left outline-none transition-colors hover:bg-slate-100 focus-visible:ring-3 focus-visible:ring-blue-500/20' aria-label='打开用户菜单'>
          <Avatar className='size-8 cursor-pointer'><AvatarImage alt={user.name || ''} /><AvatarFallback className='bg-blue-50 text-xs font-semibold text-blue-700'>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
          <span className='hidden max-w-28 truncate text-sm font-medium text-[#3b465b] sm:block'>{displayName}</span>
          <ChevronDown className='size-3.5 text-[#929bad]' />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' sideOffset={8} className='flex min-w-48 flex-col gap-1 rounded-xl p-1.5 shadow-[var(--zx-shadow-float)]'>
        <DropdownMenuItem asChild><Link href='/dashboard/workbench' className='flex cursor-pointer items-center'><Home className='mr-2 size-4' />后台</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href='/dashboard/settings' className='flex cursor-pointer items-center'><Settings className='mr-2 size-4' />设置</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><button type='button' onClick={handleSignOut} className='flex w-full cursor-pointer items-center'><LogOut className='mr-2 size-4' />退出登录</button></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
