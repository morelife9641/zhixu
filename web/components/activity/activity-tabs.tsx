'use client';

import { Activity, Settings2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function ActivityTabs({
  businessCount,
  systemCount,
  business,
  system,
}: {
  businessCount: number;
  systemCount: number;
  business: React.ReactNode;
  system: React.ReactNode;
}) {
  return (
    <Tabs defaultValue="business" className="mt-5">
      <TabsList>
        <TabsTrigger value="business" className="group"><Activity />业务记录 <Count>{businessCount}</Count></TabsTrigger>
        <TabsTrigger value="system" className="group"><Settings2 />系统记录 <Count>{systemCount}</Count></TabsTrigger>
      </TabsList>
      <TabsContent value="business" className="mt-4">{business}</TabsContent>
      <TabsContent value="system" className="mt-4">{system}</TabsContent>
    </Tabs>
  );
}

function Count({ children }: { children: number }) {
  return <span className="zx-data-number min-w-5 rounded-full bg-slate-100 px-1.5 py-0.5 text-center text-[10px] text-slate-500 group-data-[state=active]:bg-blue-100 group-data-[state=active]:text-blue-700">{children}</span>;
}
