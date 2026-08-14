'use client';

import { ChangeEvent, useRef, useState } from 'react';
import { Download, FileSpreadsheet, LoaderCircle, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

type ImportRow = {
  id: string;
  name: string;
  sku: string;
  unit: string;
  stock: string;
  lowStockThreshold: string;
  categoryPath: string;
  status?: 'create' | 'restore' | 'skip' | 'invalid' | 'unverified';
  statusMessage?: string;
};

const template = '\uFEFF商品名称,商品编码,单位,初始库存,预警库存,商品分类\n西装马甲,SUIT-VEST-001,件,20,5,男装/西装 / 套装/西装马甲\n';

function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (character === '"') {
      if (quoted && content[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (character === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && content[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += character;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function rowValue(headers: string[], row: string[], ...names: string[]) {
  const index = headers.findIndex((header) => names.includes(header));
  return index >= 0 ? row[index] || '' : '';
}

export function CsvImport() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function previewRows(items: ImportRow[]) {
    if (!items.length) return;
    try {
      const response = await fetch('/api/inventory/import/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors(result.errors || [result.error || '无法校验导入差异']);
        return;
      }
      setRows((current) => current.map((row, index) => {
        const preview = result.rows[index];
        return preview ? { ...row, status: preview.status, statusMessage: preview.message } : row;
      }));
    } catch {
      setErrors(['无法连接差异校验服务']);
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([template], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '织序-商品导入模板.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setMessage('目前请选择 CSV 文件');
      return;
    }
    const parsed = parseCsv((await file.text()).replace(/^\uFEFF/, ''));
    if (parsed.length < 2) {
      setMessage('CSV 至少需要表头和一行商品数据');
      return;
    }
    const headers = parsed[0].map((header) => header.trim());
    const importRows = parsed.slice(1).filter((row) => row.some(Boolean)).map((row, index) => ({
      id: `${Date.now()}-${index}`,
      name: rowValue(headers, row, '商品名称', 'name'),
      sku: rowValue(headers, row, '商品编码', 'SKU', 'sku'),
      unit: rowValue(headers, row, '单位', 'unit') || '件',
      stock: rowValue(headers, row, '初始库存', '库存', 'stock') || '0',
      lowStockThreshold: rowValue(headers, row, '预警库存', '低库存预警', 'lowStockThreshold') || '0',
      categoryPath: rowValue(headers, row, '商品分类', '分类', 'category'),
      status: 'unverified' as const,
      statusMessage: '正在核对差异',
    }));
    setRows(importRows);
    setFileName(file.name);
    setErrors([]);
    setMessage(null);
    event.target.value = '';
    await previewRows(importRows);
  }

  function updateRow(id: string, field: keyof Omit<ImportRow, 'id'>, value: string) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value, status: 'unverified', statusMessage: '已修改，待重新校验' } : row));
  }

  function closeDialog() {
    setRows([]);
    setErrors([]);
  }

  async function confirmImport() {
    setIsImporting(true);
    setErrors([]);
    try {
      const response = await fetch('/api/inventory/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: rows }),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors(result.errors || [result.error || '导入失败']);
        return;
      }
      const categoryNote = result.unmatchedCategories ? `；${result.unmatchedCategories} 行分类未匹配，已作为未分类导入` : '';
      setMessage(`已新建 ${result.created} 个、恢复 ${result.restored} 个、跳过 ${result.skipped} 个商品${categoryNote}`);
      closeDialog();
      router.refresh();
    } catch {
      setErrors(['网络错误，暂时无法导入']);
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <>
      <div className="mt-6 rounded-[14px] border border-dashed border-blue-200 bg-blue-50/45 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-sm font-semibold text-slate-800">批量导入商品</p><p className="mt-1 text-xs leading-5 text-slate-500">选择 CSV 后先预览并编辑，点击确认才会写入库存。</p></div>
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}><Download />下载模板</Button>
        </div>
        <div className="mt-3"><input ref={inputRef} type="file" accept=".csv,text/csv" onChange={chooseFile} className="block h-9 w-full text-sm file:mr-3 file:h-9 file:border-0 file:bg-transparent file:text-sm file:font-medium" /></div>
        {message && <p className="mt-3 text-xs text-blue-700">{message}</p>}
      </div>

      {rows.length > 0 && <div className="fixed inset-0 z-50 flex items-end bg-slate-950/45 p-0 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="导入商品预览">
        <div className="max-h-[92vh] w-full overflow-hidden rounded-t-2xl bg-white shadow-[var(--zx-shadow-float)] sm:max-w-6xl sm:rounded-2xl">
          <div className="flex items-start justify-between border-b px-5 py-4"><div><p className="text-base font-semibold text-slate-900">确认导入商品</p><p className="mt-1 text-xs text-slate-500">{fileName} · 共 {rows.length} 行。可直接修改单元格或删除不需要的行。</p></div><Button type="button" variant="ghost" size="sm" onClick={closeDialog}>取消</Button></div>
          <div className="max-h-[58vh] overflow-auto"><table className="min-w-[1100px] w-full text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3 font-medium">处理结果</th><th className="px-4 py-3 font-medium">商品名称</th><th className="px-4 py-3 font-medium">SKU</th><th className="px-4 py-3 font-medium">单位</th><th className="px-4 py-3 font-medium">初始库存</th><th className="px-4 py-3 font-medium">预警库存</th><th className="px-4 py-3 font-medium">分类路径</th><th className="px-4 py-3"></th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t"><td className="p-2"><span className={`inline-flex rounded-full px-2 py-1 text-xs ${row.status === 'create' ? 'bg-emerald-100 text-emerald-700' : row.status === 'restore' ? 'bg-sky-100 text-sky-700' : row.status === 'skip' ? 'bg-slate-100 text-slate-600' : row.status === 'invalid' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>{row.status === 'create' ? '新建' : row.status === 'restore' ? '恢复' : row.status === 'skip' ? '跳过' : row.status === 'invalid' ? '需处理' : '待校验'}</span><p className="mt-1 max-w-28 text-[11px] leading-4 text-slate-400">{row.statusMessage}</p></td><td className="p-2"><input value={row.name} onChange={(event) => updateRow(row.id, 'name', event.target.value)} className="h-8 w-full rounded border px-2" /></td><td className="p-2"><input value={row.sku} onChange={(event) => updateRow(row.id, 'sku', event.target.value)} className="h-8 w-full rounded border px-2" /></td><td className="p-2"><input value={row.unit} onChange={(event) => updateRow(row.id, 'unit', event.target.value)} className="h-8 w-16 rounded border px-2" /></td><td className="p-2"><input type="number" min="0" value={row.stock} onChange={(event) => updateRow(row.id, 'stock', event.target.value)} className="h-8 w-20 rounded border px-2" /></td><td className="p-2"><input type="number" min="0" value={row.lowStockThreshold} onChange={(event) => updateRow(row.id, 'lowStockThreshold', event.target.value)} className="h-8 w-20 rounded border px-2" /></td><td className="p-2"><input value={row.categoryPath} onChange={(event) => updateRow(row.id, 'categoryPath', event.target.value)} placeholder="可选，例如 男装/西装/西装马甲" className="h-8 w-full rounded border px-2" /></td><td className="p-2"><Button type="button" variant="ghost" size="icon" aria-label="删除该行" onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}><Trash2 className="text-rose-600" /></Button></td></tr>)}</tbody></table></div>
          {errors.length > 0 && <div className="border-t bg-rose-50 px-5 py-3 text-xs text-rose-700">{errors.slice(0, 5).map((error) => <p key={error}>{error}</p>)}</div>}
          <div className="flex items-center justify-between gap-3 border-t px-5 py-4"><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => inputRef.current?.click()}><Upload />重新选择</Button><Button type="button" variant="outline" onClick={() => previewRows(rows)}><RefreshCw />重新核对差异</Button></div><Button type="button" disabled={rows.length === 0 || isImporting} onClick={confirmImport}>{isImporting ? <LoaderCircle className="animate-spin" /> : <FileSpreadsheet />}{isImporting ? '正在导入' : `确认导入 ${rows.length} 行`}</Button></div>
        </div>
      </div>}
    </>
  );
}
