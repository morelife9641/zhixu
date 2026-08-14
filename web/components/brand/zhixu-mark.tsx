import { cn } from '@/lib/utils';

export function ZhixuMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-[0_6px_16px_rgba(23,100,244,.22)]', className)} aria-hidden="true">
      <svg viewBox="0 0 32 32" className="size-6" fill="none">
        <path d="M7 8h18L7 24h18" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
