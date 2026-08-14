import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
  Package,
  ScanLine,
  Warehouse,
} from 'lucide-react';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CsvImport } from '@/components/inventory/csv-import';
import { CancelDocumentButton } from '@/components/inventory/cancel-document-button';
import { db } from '@/lib/db/drizzle';
import {
  inventoryDocumentLines,
  inventoryDocuments,
  inventoryItems,
  stockBalances,
  stockLedgerEntries,
  users,
  warehouses,
} from '@/lib/db/schema';
import { getTeamForUser } from '@/lib/db/queries';
import { requireEnabledModule } from '@/lib/modules/access';
import { isInternalInventorySku } from '@/lib/inventory/presentation';
import {
  InventoryWorkspace,
  type InventoryViewId,
} from '@/components/inventory/inventory-workspace';
import { Suspense } from 'react';
import { PurchaseOcrImport } from '@/components/inventory/purchase-ocr-import';

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; document?: string }>;
}) {
  const params = await searchParams;
  const view = isInventoryView(params.view) ? params.view : 'overview';
  const selectedDocumentId = Number(params.document || 0);

  return (
    <Suspense fallback={<InventoryPending initialView={view} />}>
      <InventoryData initialView={view} selectedDocumentId={selectedDocumentId} />
    </Suspense>
  );
}

async function InventoryData({ initialView, selectedDocumentId }: { initialView: InventoryViewId; selectedDocumentId: number }) {
  await requireEnabledModule('inventory');
  const team = await getTeamForUser();
  if (!team) return null;

  const [itemRows, documents, documentLines, ledger, warehouseList] = await Promise.all([
    db
      .select({
        id: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        variant: inventoryItems.variant,
        unit: inventoryItems.unit,
        lowStockThreshold: inventoryItems.lowStockThreshold,
        updatedAt: inventoryItems.updatedAt,
        warehouseId: stockBalances.warehouseId,
        warehouseStock: stockBalances.quantity,
        warehouseName: warehouses.name,
      })
      .from(inventoryItems)
      .leftJoin(
        stockBalances,
        and(eq(stockBalances.itemId, inventoryItems.id), eq(stockBalances.teamId, team.id))
      )
      .leftJoin(warehouses, eq(warehouses.id, stockBalances.warehouseId))
      .where(and(eq(inventoryItems.teamId, team.id), isNull(inventoryItems.archivedAt)))
      .orderBy(desc(inventoryItems.updatedAt)),
    db
      .select()
      .from(inventoryDocuments)
      .where(eq(inventoryDocuments.teamId, team.id))
      .orderBy(desc(inventoryDocuments.businessDate), desc(inventoryDocuments.id))
      .limit(200),
    db
      .select({
        id: inventoryDocumentLines.id,
        documentId: inventoryDocumentLines.documentId,
        lineNo: inventoryDocumentLines.lineNo,
        itemId: inventoryDocumentLines.itemId,
        itemName: inventoryItems.name,
        sku: inventoryItems.sku,
        variant: inventoryItems.variant,
        quantity: inventoryDocumentLines.quantity,
        quantityDelta: inventoryDocumentLines.quantityDelta,
        unit: inventoryDocumentLines.unit,
        unitPriceCents: inventoryDocumentLines.unitPriceCents,
        amountCents: inventoryDocumentLines.amountCents,
        warehouseName: warehouses.name,
      })
      .from(inventoryDocumentLines)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryDocumentLines.itemId))
      .innerJoin(stockLedgerEntries, eq(stockLedgerEntries.documentLineId, inventoryDocumentLines.id))
      .innerJoin(warehouses, eq(warehouses.id, stockLedgerEntries.warehouseId))
      .where(eq(inventoryDocumentLines.teamId, team.id))
      .orderBy(inventoryDocumentLines.lineNo),
    db
      .select({
        id: stockLedgerEntries.id,
        occurredAt: stockLedgerEntries.occurredAt,
        quantityDelta: stockLedgerEntries.quantityDelta,
        balanceAfter: stockLedgerEntries.balanceAfter,
        documentId: stockLedgerEntries.documentId,
        documentNo: inventoryDocuments.documentNo,
        businessType: inventoryDocuments.businessType,
        itemName: inventoryItems.name,
        sku: inventoryItems.sku,
        variant: inventoryItems.variant,
        unit: inventoryItems.unit,
        warehouseName: warehouses.name,
        userName: users.name,
        userPhone: users.phone,
      })
      .from(stockLedgerEntries)
      .innerJoin(inventoryDocuments, eq(inventoryDocuments.id, stockLedgerEntries.documentId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, stockLedgerEntries.itemId))
      .innerJoin(warehouses, eq(warehouses.id, stockLedgerEntries.warehouseId))
      .leftJoin(users, eq(users.id, stockLedgerEntries.createdBy))
      .where(eq(stockLedgerEntries.teamId, team.id))
      .orderBy(desc(stockLedgerEntries.occurredAt), desc(stockLedgerEntries.id))
      .limit(200),
    db
      .select()
      .from(warehouses)
      .where(eq(warehouses.teamId, team.id))
      .orderBy(desc(warehouses.isDefault), warehouses.name),
  ]);

  const products = new Map<number, {
    id: number;
    name: string;
    sku: string;
    variant: string;
    unit: string;
    lowStockThreshold: number;
    updatedAt: Date;
    stock: number;
    locations: { warehouseId: number; warehouseName: string; quantity: number }[];
  }>();
  for (const row of itemRows) {
    const product = products.get(row.id) || {
      id: row.id,
      name: row.name,
      sku: row.sku,
      variant: row.variant,
      unit: row.unit,
      lowStockThreshold: row.lowStockThreshold,
      updatedAt: row.updatedAt,
      stock: 0,
      locations: [],
    };
    if (row.warehouseId && row.warehouseName) {
      const quantity = row.warehouseStock ?? 0;
      product.stock += quantity;
      product.locations.push({ warehouseId: row.warehouseId, warehouseName: row.warehouseName, quantity });
    }
    products.set(row.id, product);
  }
  const productList = [...products.values()];
  const lowStockProducts = productList.filter((item) => item.stock <= item.lowStockThreshold);
  const totalStock = productList.reduce((sum, item) => sum + item.stock, 0);
  const lineStats = new Map<number, { count: number; quantity: number; amountCents: number }>();
  for (const line of documentLines) {
    const current = lineStats.get(line.documentId) || { count: 0, quantity: 0, amountCents: 0 };
    current.count += 1;
    current.quantity += line.quantity;
    current.amountCents += line.amountCents || 0;
    lineStats.set(line.documentId, current);
  }
  const selectedDocument = documents.find((document) => document.id === selectedDocumentId);
  const selectedLines = selectedDocument
    ? documentLines.filter((line) => line.documentId === selectedDocument.id)
    : [];

  return (
    <InventoryWorkspace
      initialView={initialView}
      tools={<PurchaseOcrImport />}
      panels={{
        overview: <OverviewView
            totalProducts={productList.length}
            totalStock={totalStock}
            lowStockProducts={lowStockProducts}
            warehouseCount={warehouseList.filter((warehouse) => warehouse.isActive).length}
            documents={documents.slice(0, 8)}
            lineStats={lineStats}
          />,
        products: <ProductsView products={productList} />,
        documents: <DocumentsView
            documents={documents}
            lineStats={lineStats}
            selectedDocument={selectedDocument}
            selectedLines={selectedLines}
          />,
        ledger: <LedgerView ledger={ledger} />,
        warehouses: <WarehousesView warehouses={warehouseList} products={productList} />,
      }}
    />
  );
}

function InventoryPending({ initialView }: { initialView: InventoryViewId }) {
  const overview = <InventoryOverviewPending />;
  const list = <InventoryListPending />;
  return (
    <InventoryWorkspace
      initialView={initialView}
      tools={<PurchaseOcrImport />}
      panels={{ overview, products: list, documents: list, ledger: list, warehouses: list }}
    />
  );
}

function InventoryOverviewPending() {
  return <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[
        { label: '商品种类', icon: Package, tone: 'bg-blue-50 text-blue-700' },
        { label: '库存总量', icon: Boxes, tone: 'bg-violet-50 text-violet-700' },
        { label: '低库存', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700' },
        { label: '启用仓库', icon: Warehouse, tone: 'bg-emerald-50 text-emerald-700' },
      ].map((item) => <Card key={item.label} className="gap-0 py-0"><CardContent className="flex items-center gap-3 p-4"><span className={`flex size-10 items-center justify-center rounded-xl ${item.tone}`}><item.icon className="size-4.5" /></span><div><p className="text-xs text-slate-500">{item.label}</p><span className="mt-2 block h-5 w-12 animate-pulse rounded bg-slate-100" /></div></CardContent></Card>)}
    </div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.55fr)]">
      <InventoryPendingPanel title="最近库存单据" rows={3} />
      <InventoryPendingPanel title="库存预警" rows={3} />
    </div>
  </>;
}

function InventoryListPending() {
  return <Card className="gap-0 overflow-hidden py-0"><CardContent className="p-0"><div className="border-b border-slate-100 p-4"><span className="block h-10 w-72 animate-pulse rounded-[10px] bg-slate-100" /></div>{[0, 1, 2, 3].map((row) => <div key={row} className="flex items-center gap-4 border-b border-slate-100 px-5 py-4 last:border-0"><span className="size-9 animate-pulse rounded-lg bg-slate-100" /><div className="flex-1"><span className="block h-3.5 w-40 animate-pulse rounded bg-slate-100" /><span className="mt-2 block h-3 w-64 animate-pulse rounded bg-slate-100" /></div><span className="block h-3 w-16 animate-pulse rounded bg-slate-100" /></div>)}</CardContent></Card>;
}

function InventoryPendingPanel({ title, rows }: { title: string; rows: number }) {
  return <Card className="gap-0 overflow-hidden py-0"><CardHeader className="border-b px-5 py-4"><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="p-0">{Array.from({ length: rows }).map((_, row) => <div key={row} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5 last:border-0"><span className="size-9 animate-pulse rounded-lg bg-slate-100" /><div className="flex-1"><span className="block h-3.5 w-1/3 animate-pulse rounded bg-slate-100" /><span className="mt-2 block h-3 w-2/3 animate-pulse rounded bg-slate-100" /></div></div>)}</CardContent></Card>;
}

function OverviewView({
  totalProducts,
  totalStock,
  lowStockProducts,
  warehouseCount,
  documents,
  lineStats,
}: {
  totalProducts: number;
  totalStock: number;
  lowStockProducts: ProductRow[];
  warehouseCount: number;
  documents: DocumentRow[];
  lineStats: Map<number, { count: number; quantity: number; amountCents: number }>;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Package} label="商品种类" value={formatNumber(totalProducts)} hint="在库商品档案" tone="blue" />
        <MetricCard icon={Boxes} label="库存总量" value={formatNumber(totalStock)} hint="所有仓库合计" tone="violet" />
        <MetricCard icon={AlertTriangle} label="低库存" value={formatNumber(lowStockProducts.length)} hint="达到或低于预警线" tone={lowStockProducts.length ? 'amber' : 'green'} />
        <MetricCard icon={Warehouse} label="启用仓库" value={formatNumber(warehouseCount)} hint="当前库存节点" tone="green" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.55fr)]">
        <Card className="gap-0 py-0">
          <CardHeader className="flex-row items-center justify-between border-b px-5 py-4">
            <CardTitle className="text-base">最近库存单据</CardTitle>
            <Link href="/dashboard/inventory?view=documents" className="text-sm font-medium text-blue-700 hover:text-blue-800">查看全部</Link>
          </CardHeader>
          <CardContent className="px-0">
            {documents.length ? (
              <div className="divide-y divide-slate-100">
                {documents.map((document) => (
                  <DocumentListRow key={document.id} document={document} stats={lineStats.get(document.id)} />
                ))}
              </div>
            ) : <EmptyState title="还没有库存单据" description="从小程序入库、出库或导入商品后，单据会出现在这里。" />}
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-base">库存预警</CardTitle>
          </CardHeader>
          <CardContent className="px-5 py-2">
            {lowStockProducts.length ? (
              <div className="divide-y divide-slate-100">
                {lowStockProducts.slice(0, 8).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-sm font-semibold text-amber-700">{item.name.slice(0, 1)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{item.name}{item.variant ? ` · ${item.variant}` : ''}</p>
                      <p className="mt-0.5 text-xs text-slate-400">预警值 {item.lowStockThreshold}{item.unit}</p>
                    </div>
                    <p className="text-sm font-semibold text-amber-700">{item.stock}{item.unit}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center px-4 py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 className="size-5" /></span>
                <p className="mt-3 text-sm font-medium text-slate-800">库存状态正常</p>
                <p className="mt-1 text-xs text-slate-400">当前没有达到预警线的商品</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function ProductsView({ products }: { products: ProductRow[] }) {
  return (
    <>
      <CsvImport />
      <Card className="mt-5 gap-0 overflow-hidden py-0">
        {products.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b bg-slate-50/80 text-xs text-slate-500">
                <tr>
                  <TableHead>商品</TableHead>
                  <TableHead>货号 / SKU</TableHead>
                  <TableHead>仓库分布</TableHead>
                  <TableHead className="text-right">库存余额</TableHead>
                  <TableHead className="text-right">预警值</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>更新时间</TableHead>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((item) => {
                  const low = item.stock <= item.lowStockThreshold;
                  return (
                    <tr key={item.id} className="bg-white transition-colors hover:bg-slate-50/70">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 font-semibold text-blue-700">{item.name.slice(0, 1)}</span>
                          <div><p className="font-medium text-slate-900">{item.name}</p>{item.variant && <p className="mt-0.5 text-xs text-slate-400">规格：{item.variant}</p>}</div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">{isInternalInventorySku(item.sku) ? '未设置' : item.sku}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {item.locations.length ? item.locations.map((location) => (
                            <span key={location.warehouseId} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">{location.warehouseName} {location.quantity}</span>
                          )) : <span className="text-xs text-slate-400">暂无余额</span>}
                        </div>
                      </TableCell>
                      <TableCell className={`text-right font-semibold ${low ? 'text-amber-700' : 'text-slate-900'}`}>{item.stock} {item.unit}</TableCell>
                      <TableCell className="text-right text-slate-500">{item.lowStockThreshold} {item.unit}</TableCell>
                      <TableCell><StatusPill tone={low ? 'amber' : 'green'}>{low ? '需补货' : '正常'}</StatusPill></TableCell>
                      <TableCell className="text-xs text-slate-400">{formatDateTime(item.updatedAt)}</TableCell>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="还没有商品" description="使用上方 CSV 导入，或在小程序中手动添加第一件商品。" />}
      </Card>
    </>
  );
}

function DocumentsView({
  documents,
  lineStats,
  selectedDocument,
  selectedLines,
}: {
  documents: DocumentRow[];
  lineStats: Map<number, { count: number; quantity: number; amountCents: number }>;
  selectedDocument?: DocumentRow;
  selectedLines: DocumentLineRow[];
}) {
  return (
    <div className={`grid gap-6 ${selectedDocument ? 'xl:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
      <Card className="gap-0 overflow-hidden py-0">
        {documents.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b bg-slate-50/80 text-xs text-slate-500">
                <tr>
                  <TableHead>单据编号</TableHead>
                  <TableHead>业务类型</TableHead>
                  <TableHead>往来方 / 备注</TableHead>
                  <TableHead className="text-right">商品行</TableHead>
                  <TableHead className="text-right">数量</TableHead>
                  <TableHead>业务日期</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((document) => {
                  const stats = lineStats.get(document.id);
                  const active = selectedDocument?.id === document.id;
                  return (
                    <tr key={document.id} className={active ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50/70'}>
                      <TableCell><Link href={`/dashboard/inventory?view=documents&document=${document.id}`} className="font-medium text-slate-900 hover:text-blue-700">{document.documentNo}</Link></TableCell>
                      <TableCell><DocumentTypePill type={document.documentType} businessType={document.businessType} /></TableCell>
                      <TableCell className="max-w-56 truncate text-slate-500">{document.counterpartyName || document.remark || '无'}</TableCell>
                      <TableCell className="text-right text-slate-700">{stats?.count || 0}</TableCell>
                      <TableCell className="text-right font-medium text-slate-900">{formatNumber(stats?.quantity || 0)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDate(document.businessDate)}</TableCell>
                      <TableCell><DocumentStatus status={document.docStatus} /></TableCell>
                      <TableCell><Link href={`/dashboard/inventory?view=documents&document=${document.id}`} aria-label={`查看单据 ${document.documentNo}`} className="flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-blue-700"><ChevronRight className="size-4" /></Link></TableCell>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="还没有库存单据" description="库存操作发生后，系统会自动生成正式单据。" />}
      </Card>

      {selectedDocument && (
        <Card className="h-fit gap-0 overflow-hidden py-0 xl:sticky xl:top-6">
          <CardHeader className="border-b px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400">库存单据详情</p>
                <CardTitle className="mt-1 font-mono text-base">{selectedDocument.documentNo}</CardTitle>
              </div>
              <Link href="/dashboard/inventory?view=documents" className="text-xs font-medium text-slate-500 hover:text-slate-900">关闭</Link>
            </div>
          </CardHeader>
          <CardContent className="px-5 py-5">
            <div className="grid grid-cols-2 gap-x-5 gap-y-4 text-sm">
              <InfoItem label="业务类型" value={businessTypeLabel(selectedDocument.businessType)} />
              <InfoItem label="单据状态" value={statusLabel(selectedDocument.docStatus)} />
              <InfoItem label="业务日期" value={formatDate(selectedDocument.businessDate)} />
              <InfoItem label="来源" value={sourceLabel(selectedDocument.sourceType)} />
              <InfoItem label="往来方" value={selectedDocument.counterpartyName || '未填写'} />
              <InfoItem label="商品行" value={`${selectedLines.length} 行`} />
            </div>
            {selectedDocument.remark && <div className="mt-5 rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400">备注</p><p className="mt-1 text-sm leading-6 text-slate-700">{selectedDocument.remark}</p></div>}

            <div className="mt-6 border-t pt-5">
              <p className="text-sm font-semibold text-slate-900">商品明细</p>
              <div className="mt-2 divide-y divide-slate-100">
                {selectedLines.map((line) => (
                  <div key={line.id} className="py-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{line.itemName}{line.variant ? ` · ${line.variant}` : ''}</p><p className="mt-1 text-xs text-slate-400">{isInternalInventorySku(line.sku) ? '未设置货号' : line.sku} · {line.warehouseName || '默认仓库'}</p></div>
                      <p className={`shrink-0 text-sm font-semibold ${line.quantityDelta > 0 ? 'text-emerald-700' : 'text-orange-700'}`}>{line.quantityDelta > 0 ? '+' : ''}{line.quantityDelta}{line.unit}</p>
                    </div>
                    {(line.unitPriceCents != null || line.amountCents != null) && <p className="mt-2 text-right text-xs text-slate-400">单价 {formatMoney(line.unitPriceCents || 0)} · 金额 {formatMoney(line.amountCents || 0)}</p>}
                  </div>
                ))}
              </div>
            </div>
            {selectedDocument.docStatus === 'confirmed' && selectedDocument.businessType !== 'reversal' && (
              <div className="mt-5 border-t pt-5">
                <CancelDocumentButton documentId={selectedDocument.id} documentNo={selectedDocument.documentNo} />
                <p className="mt-2 text-xs leading-5 text-slate-400">取消后系统会生成反向库存单据，原始记录不会被删除。</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LedgerView({ ledger }: { ledger: LedgerRow[] }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      {ledger.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b bg-slate-50/80 text-xs text-slate-500">
              <tr>
                <TableHead>发生时间</TableHead>
                <TableHead>商品</TableHead>
                <TableHead>仓库</TableHead>
                <TableHead>来源单据</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead className="text-right">数量变化</TableHead>
                <TableHead className="text-right">结存</TableHead>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((entry) => (
                <tr key={entry.id} className="bg-white hover:bg-slate-50/70">
                  <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(entry.occurredAt)}</TableCell>
                  <TableCell><p className="font-medium text-slate-900">{entry.itemName}{entry.variant ? ` · ${entry.variant}` : ''}</p><p className="mt-0.5 font-mono text-xs text-slate-400">{isInternalInventorySku(entry.sku) ? '未设置货号' : entry.sku}</p></TableCell>
                  <TableCell className="text-slate-600">{entry.warehouseName}</TableCell>
                  <TableCell><Link href={`/dashboard/inventory?view=documents&document=${entry.documentId}`} className="font-mono text-xs font-medium text-blue-700 hover:underline">{entry.documentNo}</Link><p className="mt-0.5 text-xs text-slate-400">{businessTypeLabel(entry.businessType)}</p></TableCell>
                  <TableCell className="text-slate-500">{entry.userName || entry.userPhone || '系统'}</TableCell>
                  <TableCell className={`text-right font-semibold ${entry.quantityDelta > 0 ? 'text-emerald-700' : 'text-orange-700'}`}>{entry.quantityDelta > 0 ? '+' : ''}{entry.quantityDelta}{entry.unit}</TableCell>
                  <TableCell className="text-right font-semibold text-slate-900">{entry.balanceAfter}{entry.unit}</TableCell>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="还没有库存台账" description="确认库存单据后，每一笔数量变化都会记录在这里。" />}
    </Card>
  );
}

function WarehousesView({ warehouses: warehouseList, products }: { warehouses: WarehouseRow[]; products: ProductRow[] }) {
  const stats = new Map<number, { skuCount: number; quantity: number }>();
  for (const product of products) {
    for (const location of product.locations) {
      const current = stats.get(location.warehouseId) || { skuCount: 0, quantity: 0 };
      current.skuCount += 1;
      current.quantity += location.quantity;
      stats.set(location.warehouseId, current);
    }
  }

  return warehouseList.length ? (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {warehouseList.map((warehouse) => {
        const warehouseStats = stats.get(warehouse.id) || { skuCount: 0, quantity: 0 };
        return (
          <Card key={warehouse.id} className="gap-0 py-0">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-4">
                <span className="flex size-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Building2 className="size-5" /></span>
                <div className="flex gap-1.5">{warehouse.isDefault && <StatusPill tone="blue">默认仓库</StatusPill>}<StatusPill tone={warehouse.isActive ? 'green' : 'slate'}>{warehouse.isActive ? '启用' : '已停用'}</StatusPill></div>
              </div>
              <h3 className="mt-5 font-semibold text-slate-950">{warehouse.name}</h3>
              <p className="mt-1 font-mono text-xs text-slate-400">{warehouse.code}</p>
              <div className="mt-5 grid grid-cols-2 divide-x rounded-lg border border-slate-100 bg-slate-50/70 py-3 text-center">
                <div><p className="text-lg font-semibold text-slate-950">{formatNumber(warehouseStats.skuCount)}</p><p className="mt-0.5 text-xs text-slate-400">商品种类</p></div>
                <div><p className="text-lg font-semibold text-slate-950">{formatNumber(warehouseStats.quantity)}</p><p className="mt-0.5 text-xs text-slate-400">库存总量</p></div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  ) : <Card className="gap-0 py-0"><EmptyState title="还没有仓库" description="首次库存操作时，系统会自动创建默认仓库。" /></Card>;
}

function DocumentListRow({ document, stats }: { document: DocumentRow; stats?: { count: number; quantity: number; amountCents: number } }) {
  return (
    <Link href={`/dashboard/inventory?view=documents&document=${document.id}`} className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-slate-50">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${document.documentType === 'receipt' ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'}`}>
        {document.documentType === 'receipt' ? <ArrowDownToLine className="size-4" /> : <ArrowUpFromLine className="size-4" />}
      </span>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-900">{businessTypeLabel(document.businessType)}</p><p className="mt-0.5 truncate font-mono text-xs text-slate-400">{document.documentNo}</p></div>
      <div className="hidden text-right sm:block"><p className="text-sm font-medium text-slate-700">{stats?.count || 0} 行 · {formatNumber(stats?.quantity || 0)} 件</p><p className="mt-0.5 text-xs text-slate-400">{formatDate(document.businessDate)}</p></div>
      <DocumentStatus status={document.docStatus} />
      <ChevronRight className="size-4 shrink-0 text-slate-300" />
    </Link>
  );
}

function MetricCard({ icon: Icon, label, value, hint, tone }: { icon: typeof Boxes; label: string; value: string; hint: string; tone: 'blue' | 'violet' | 'amber' | 'green' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    amber: 'bg-amber-50 text-amber-700',
    green: 'bg-emerald-50 text-emerald-700',
  };
  return <Card className="gap-0 py-0"><CardContent className="flex items-center gap-4 p-5"><span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="size-5" /></span><div><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value}</p><p className="mt-0.5 text-xs text-slate-400">{hint}</p></div></CardContent></Card>;
}

function DocumentTypePill({ type, businessType }: { type: string; businessType: string }) {
  const receipt = type === 'receipt';
  return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${receipt ? 'bg-emerald-50 text-emerald-700' : type === 'issue' ? 'bg-orange-50 text-orange-700' : 'bg-violet-50 text-violet-700'}`}>{receipt ? <ArrowDownToLine className="size-3" /> : type === 'issue' ? <ArrowUpFromLine className="size-3" /> : <ScanLine className="size-3" />}{businessTypeLabel(businessType)}</span>;
}

function DocumentStatus({ status }: { status: string }) {
  return <StatusPill tone={status === 'confirmed' ? 'green' : status === 'cancelled' ? 'slate' : 'amber'}>{statusLabel(status)}</StatusPill>;
}

function StatusPill({ tone, children }: { tone: 'blue' | 'green' | 'amber' | 'slate'; children: React.ReactNode }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', slate: 'bg-slate-100 text-slate-500' };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

function TableHead({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <th className={`whitespace-nowrap px-4 py-3 font-medium ${className}`}>{children}</th>;
}

function TableCell({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3.5 align-middle ${className}`}>{children}</td>;
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-slate-400">{label}</p><p className="mt-1 font-medium text-slate-700">{value}</p></div>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center"><span className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Package className="size-5" /></span><p className="mt-4 text-sm font-medium text-slate-800">{title}</p><p className="mt-1 max-w-sm text-xs leading-5 text-slate-400">{description}</p></div>;
}

function isInventoryView(value?: string): value is InventoryViewId {
  return value === 'overview' || value === 'products' || value === 'documents' || value === 'ledger' || value === 'warehouses';
}

function businessTypeLabel(value: string) {
  const labels: Record<string, string> = {
    purchase: '采购入库',
    sale: '销售出库',
    manual_receipt: '手工入库',
    manual_issue: '手工出库',
    opening_balance: '期初入库',
    reversal: '取消冲销',
  };
  return labels[value] || value;
}

function statusLabel(value: string) {
  return value === 'confirmed' ? '已确认' : value === 'cancelled' ? '已取消' : value === 'draft' ? '草稿' : value;
}

function sourceLabel(value: string | null) {
  const labels: Record<string, string> = {
    mini_program_manual: '小程序手工录入',
    quick_sale: '小程序快速销售',
    sales_order: 'CRM 正式销售单',
    ocr_purchase: '小程序 OCR 进货单',
    ocr_sale: '小程序 OCR 销售单',
    csv_import: 'CSV 批量导入',
    inventory_document: '库存单据冲销',
  };
  return value ? labels[value] || value : '系统';
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('zh-CN').format(value);
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(value / 100);
}

type ProductRow = {
  id: number;
  name: string;
  sku: string;
  variant: string;
  unit: string;
  lowStockThreshold: number;
  updatedAt: Date;
  stock: number;
  locations: { warehouseId: number; warehouseName: string; quantity: number }[];
};
type DocumentRow = typeof inventoryDocuments.$inferSelect;
type WarehouseRow = typeof warehouses.$inferSelect;
type DocumentLineRow = {
  id: number;
  documentId: number;
  lineNo: number;
  itemId: number;
  itemName: string;
  sku: string;
  variant: string;
  quantity: number;
  quantityDelta: number;
  unit: string;
  unitPriceCents: number | null;
  amountCents: number | null;
  warehouseName: string | null;
};
type LedgerRow = {
  id: number;
  occurredAt: Date;
  quantityDelta: number;
  balanceAfter: number;
  documentId: number;
  documentNo: string;
  businessType: string;
  itemName: string;
  sku: string;
  variant: string;
  unit: string;
  warehouseName: string;
  userName: string | null;
  userPhone: string | null;
};
