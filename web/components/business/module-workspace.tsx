'use client';

import type { LucideIcon } from 'lucide-react';
import { PageHeading } from '@/components/layout/page-heading';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type WorkspaceTab<T extends string> = {
  id: T;
  label: string;
  icon: LucideIcon;
};

export function ModuleWorkspace<T extends string>({
  title,
  description,
  icon,
  value,
  onValueChange,
  tabs,
  panels,
  actions,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  value: T;
  onValueChange: (value: T) => void;
  tabs: WorkspaceTab<T>[];
  panels: Record<T, React.ReactNode>;
  actions?: React.ReactNode;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as T)} className='min-h-full bg-background'>
      <section className='zx-page'>
        <PageHeading title={title} description={description} icon={icon} actions={actions} />
        <TabsList className='mt-5 max-w-full overflow-x-auto'>
          {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id}><tab.icon />{tab.label}</TabsTrigger>)}
        </TabsList>
        <div className='mt-4'>
          {tabs.map((tab) => <TabsContent key={tab.id} value={tab.id} className='mt-0'>{panels[tab.id]}</TabsContent>)}
        </div>
      </section>
    </Tabs>
  );
}
