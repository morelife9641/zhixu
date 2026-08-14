import type { LucideIcon } from 'lucide-react';

export function PageHeading({
  title,
  description,
  icon: Icon,
  actions,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="size-5" /></span>}
        <div>
          <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#172033]">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-[#6b768a]">{description}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
