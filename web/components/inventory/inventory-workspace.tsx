'use client';

import {
  Boxes,
  CheckCircle2,
  ClipboardList,
  History,
  Package,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeading } from '@/components/layout/page-heading';

export type InventoryViewId = 'overview' | 'products' | 'documents' | 'ledger' | 'warehouses';

const viewMeta = {
  overview: { label: '库存概览', description: '查看库存健康度和最近业务变化', icon: Boxes },
  products: { label: '商品库存', description: '按商品和仓库查看实时库存余额', icon: Package },
  documents: { label: '库存单据', description: '追踪每一次入库、出库和库存调整', icon: ClipboardList },
  ledger: { label: '库存台账', description: '查看不可变更的逐笔库存流水', icon: History },
  warehouses: { label: '仓库', description: '查看企业的仓库和库存分布', icon: Warehouse },
} satisfies Record<InventoryViewId, { label: string; description: string; icon: typeof Boxes }>;

export function InventoryWorkspace({
  initialView,
  panels,
  tools,
}: {
  initialView: InventoryViewId;
  panels: Record<InventoryViewId, React.ReactNode>;
  tools?: React.ReactNode;
}) {
  function syncView(value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', value);
    url.searchParams.delete('document');
    window.history.replaceState(window.history.state, '', url);
  }

  return (
    <Tabs defaultValue={initialView} onValueChange={syncView} className="min-h-full bg-background">
      <section className="zx-page">
        <PageHeading
          title="库存中心"
          description="商品、单据、余额与台账共享同一套实时数据。"
          icon={Warehouse}
          actions={
            <>
              {tools}
              <span className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="size-3.5" />
                双端数据已连接
              </span>
              <Button asChild variant="outline"><Link href="/dashboard/activity">操作记录</Link></Button>
            </>
          }
        />

          <TabsList className="mt-5 max-w-full overflow-x-auto">
            {(Object.keys(viewMeta) as InventoryViewId[]).map((id) => {
              const item = viewMeta[id];
              return (
                <TabsTrigger
                  key={id}
                  value={id}
                >
                  <item.icon />{item.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
      <div className="mt-4">
        {(Object.keys(viewMeta) as InventoryViewId[]).map((id) => (
          <TabsContent key={id} value={id} className="mt-0">
            {panels[id]}
          </TabsContent>
        ))}
      </div>
      </section>
    </Tabs>
  );
}
