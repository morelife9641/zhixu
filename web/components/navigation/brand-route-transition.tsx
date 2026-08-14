'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ZhixuMark } from '@/components/brand/zhixu-mark';

type Phase = 'idle' | 'cover' | 'reveal';

const isBrandPage = (pathname: string) => pathname === '/' || pathname === '/sign-in' || pathname === '/sign-up';

export function BrandRouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const targetRef = useRef('');
  const navigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (phase !== 'cover' || pathname !== targetRef.current.split('?')[0]) return;
    const revealFrame = requestAnimationFrame(() => setPhase('reveal'));
    finishTimerRef.current = setTimeout(() => {
      setPhase('idle');
      targetRef.current = '';
    }, 720);
    return () => cancelAnimationFrame(revealFrame);
  }, [pathname, phase]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || phase !== 'idle') return;
      const anchor = (event.target as Element | null)?.closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.hash || !isBrandPage(pathname) || !isBrandPage(url.pathname) || url.pathname === pathname) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      event.preventDefault();
      targetRef.current = url.pathname + url.search;
      setPhase('cover');
      navigationTimerRef.current = setTimeout(() => router.push(targetRef.current), 610);
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [pathname, phase, router]);

  useEffect(() => {
    return () => {
      if (navigationTimerRef.current) clearTimeout(navigationTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    };
  }, []);

  return (
    <>
      {children}
      <div className="zx-route-curtain" data-phase={phase} aria-hidden="true">
        <span /><span /><span /><span /><span /><span />
        <div className="zx-route-curtain-mark">
          <ZhixuMark className="size-11 rounded-[12px] shadow-none" />
          <div><strong>织序</strong><small>业务有序，协作有迹</small></div>
        </div>
      </div>
    </>
  );
}
