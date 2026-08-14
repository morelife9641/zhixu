'use client';

import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, ScanLine, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type OcrLine = {
  sourceKey?: string;
  name: string;
  sku: string;
  variant: string;
  quantity: string;
  unit: string;
  unitPriceYuan: string;
  amountYuan: string;
};

type OcrDraft = {
  supplierName: string;
  receiptNo: string;
  receiptDate: string;
  shippingFeeYuan: string;
  totalAmountYuan: string;
  lines: OcrLine[];
};

const units = ['件', '个', '盒', '包', '箱', '套', '双', '瓶', '千克'];

function money(cents: unknown) {
  return ((Number(cents) || 0) / 100).toFixed(2);
}

function prepareDraft(value: any): OcrDraft {
  const lines = (value?.lines || []).map((line: any) => ({
    sourceKey: line.sourceKey,
    name: line.name || '',
    sku: line.sku || '',
    variant: line.variant || '',
    quantity: String(line.quantity || ''),
    unit: line.unit || '件',
    unitPriceYuan: money(line.unitPriceCents),
    amountYuan: money(line.amountCents),
  }));
  return {
    supplierName: value?.supplierName || '',
    receiptNo: value?.receiptNo || '',
    receiptDate: value?.receiptDate || '',
    shippingFeeYuan: money(value?.shippingFeeCents),
    totalAmountYuan: money(value?.totalAmountCents),
    lines,
  };
}

export function PurchaseOcrImport() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [draft, setDraft] = useState<OcrDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/bmp'].includes(selected.type)) {
      setError('请选择 JPG、PNG 或 BMP 图片');
      setOpen(true);
      return;
    }
    if (selected.size > 3 * 1024 * 1024) {
      setError('单张图片不能超过 3MB');
      setOpen(true);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setDraft(null);
    setError('');
    setSuccess('');
    setOpen(true);
  }

  function resetImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setDraft(null);
    setError('');
  }

  async function recognize() {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/mobile/inventory/ocr', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '进货单识别失败');
      setDraft(prepareDraft(result.draft));
      if (result.imageUrl) setPreviewUrl(result.imageUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '进货单识别失败');
    } finally {
      setBusy(false);
    }
  }

  function updateHeader(field: keyof Omit<OcrDraft, 'lines'>, value: string) {
    setDraft((current) => {
      if (!current) return current;
      const next = { ...current, [field]: value };
      if (field === 'shippingFeeYuan') next.totalAmountYuan = calculateTotal(current.lines, value);
      return next;
    });
  }

  function updateLine(index: number, field: keyof OcrLine, value: string) {
    setDraft((current) => {
      if (!current) return current;
      const lines = current.lines.map((line, currentIndex) => {
        if (currentIndex !== index) return line;
        const next = { ...line, [field]: value };
        if (field === 'quantity' || field === 'unitPriceYuan') {
          next.amountYuan = ((Number(next.quantity) || 0) * (Number(next.unitPriceYuan) || 0)).toFixed(2);
        }
        return next;
      });
      return { ...current, lines, totalAmountYuan: calculateTotal(lines, current.shippingFeeYuan) };
    });
  }

  function removeLine(index: number) {
    setDraft((current) => {
      if (!current) return current;
      const line = current.lines[index];
      if (!window.confirm(`确定删除《${line?.name || '未命名商品'}》吗？`)) return current;
      const lines = current.lines.filter((_, currentIndex) => currentIndex !== index);
      return { ...current, lines, totalAmountYuan: calculateTotal(lines, current.shippingFeeYuan) };
    });
  }

  async function confirmImport() {
    if (!draft || busy) return;
    if (!draft.lines.length) return setError('没有可入库的商品行');
    const moneyPattern = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
    if (draft.lines.some((line) => !line.name.trim() || !/^[1-9]\d*$/.test(line.quantity))) {
      return setError('请填写商品名称，并确保数量为大于 0 的整数');
    }
    if (draft.lines.some((line) => !moneyPattern.test(line.unitPriceYuan || '0') || !moneyPattern.test(line.amountYuan || '0'))) {
      return setError('单价和金额必须是最多保留两位小数的数字');
    }
    if (!window.confirm(`确认导入《${draft.receiptNo || '未命名进货单'}》的 ${draft.lines.length} 行商品并更新库存吗？`)) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/mobile/inventory/purchase/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptNo: draft.receiptNo.trim(),
          supplierName: draft.supplierName.trim(),
          receiptDate: draft.receiptDate.trim(),
          totalAmountCents: Math.round((Number(draft.totalAmountYuan) || 0) * 100),
          shippingFeeCents: Math.round((Number(draft.shippingFeeYuan) || 0) * 100),
          lines: draft.lines.map((line) => ({
            name: line.name.trim(), sku: line.sku.trim(), variant: line.variant.trim(),
            quantity: Number(line.quantity), unit: line.unit || '件',
            amountCents: Math.round((Number(line.amountYuan) || 0) * 100),
            sizeBreakdown: line.variant ? { [line.variant]: Number(line.quantity) } : {},
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '进货单入库失败');
      setSuccess(`进货单 ${result.receiptNo} 已入库，共 ${result.lineCount} 行商品`);
      setDraft(null);
      setFile(null);
      setPreviewUrl('');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '进货单入库失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/bmp" className="hidden" onChange={chooseImage} />
      <Button type="button" onClick={() => { setOpen(true); setError(''); }}><ScanLine />识别进货单</Button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end bg-slate-950/45 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="识别进货单">
          <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-[var(--zx-shadow-float)] sm:max-w-6xl sm:rounded-2xl">
            <div className="flex shrink-0 items-center justify-between border-b px-5 py-4">
              <div><h2 className="font-semibold text-slate-950">识别进货单</h2><p className="mt-1 text-xs text-slate-500">上传图片识别，确认前可以修改每一项数据。</p></div>
              <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="关闭"><X /></Button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {!file && !success && (
                <button type="button" className="flex min-h-64 w-full flex-col items-center justify-center rounded-xl border border-dashed border-blue-300 bg-blue-50/40 text-center" onClick={() => inputRef.current?.click()}>
                  <span className="flex size-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><ImagePlus /></span>
                  <span className="mt-4 font-semibold text-slate-900">添加进货单图片</span>
                  <span className="mt-1 text-sm text-slate-500">支持 JPG、PNG、BMP，单张不超过 3MB</span>
                </button>
              )}

              {file && (
                <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
                  <div>
                    <div className="overflow-hidden rounded-xl border bg-slate-50 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt="进货单预览" className="max-h-72 w-full rounded-lg object-contain" />
                      <div className="mt-3 flex items-center justify-between gap-3"><p className="truncate text-xs text-slate-500">{file.name}</p><button type="button" className="text-xs font-medium text-rose-600" onClick={resetImage}>删除</button></div>
                    </div>
                    {!draft && <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => inputRef.current?.click()}>重新选择</Button>}
                  </div>

                  <div className="min-w-0">
                    {busy && !draft ? (
                      <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border bg-slate-50"><Loader2 className="size-7 animate-spin text-blue-600" /><p className="mt-3 text-sm font-medium">正在识别表格并整理商品行</p></div>
                    ) : draft ? (
                      <DraftEditor draft={draft} updateHeader={updateHeader} updateLine={updateLine} removeLine={removeLine} />
                    ) : (
                      <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border bg-slate-50 px-6 text-center"><ScanLine className="size-9 text-blue-300" /><p className="mt-3 font-medium text-slate-900">图片已准备好</p><p className="mt-1 text-sm text-slate-500">点击下方“开始识别”后调用腾讯云表格 OCR。</p></div>
                    )}
                  </div>
                </div>
              )}

              {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-700">{success}</div>}
              {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-3 border-t px-5 py-4">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>关闭</Button>
              {file && !draft && <Button type="button" onClick={recognize} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ScanLine />}开始识别</Button>}
              {draft && <Button type="button" onClick={confirmImport} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null}确认入库 {draft.lines.length} 行</Button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function calculateTotal(lines: OcrLine[], shippingFeeYuan: string) {
  return (lines.reduce((sum, line) => sum + (Number(line.amountYuan) || 0), 0) + (Number(shippingFeeYuan) || 0)).toFixed(2);
}

function DraftEditor({ draft, updateHeader, updateLine, removeLine }: {
  draft: OcrDraft;
  updateHeader: (field: keyof Omit<OcrDraft, 'lines'>, value: string) => void;
  updateLine: (index: number, field: keyof OcrLine, value: string) => void;
  removeLine: (index: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-slate-50 p-4">
        <h3 className="text-sm font-semibold text-slate-900">单据信息</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="供应商"><Input value={draft.supplierName} onChange={(event) => updateHeader('supplierName', event.target.value)} /></Field>
          <Field label="进货单号"><Input value={draft.receiptNo} onChange={(event) => updateHeader('receiptNo', event.target.value)} /></Field>
          <Field label="进货日期"><Input type="date" value={draft.receiptDate} onChange={(event) => updateHeader('receiptDate', event.target.value)} /></Field>
          <Field label="运费（元）"><Input inputMode="decimal" value={draft.shippingFeeYuan} onChange={(event) => updateHeader('shippingFeeYuan', event.target.value)} /></Field>
        </div>
      </div>

      <div className="space-y-3">
        {draft.lines.map((line, index) => (
          <div key={line.sourceKey || index} className="rounded-xl border p-4">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">商品 {index + 1}</h3><Button type="button" variant="ghost" size="icon" onClick={() => removeLine(index)} aria-label={`删除 ${line.name || `商品 ${index + 1}`}`}><Trash2 className="text-rose-600" /></Button></div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="商品名称 *"><Input value={line.name} aria-invalid={!line.name.trim()} onChange={(event) => updateLine(index, 'name', event.target.value)} /></Field>
              <Field label="货号 / SKU"><Input value={line.sku} onChange={(event) => updateLine(index, 'sku', event.target.value)} /></Field>
              <Field label="规格 / 尺码"><Input value={line.variant} onChange={(event) => updateLine(index, 'variant', event.target.value)} /></Field>
              <Field label="单位"><select value={line.unit} onChange={(event) => updateLine(index, 'unit', event.target.value)} className="h-10 w-full rounded-[10px] border border-input bg-white px-3 text-sm">{units.map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
              <Field label="单价（元）"><Input inputMode="decimal" value={line.unitPriceYuan} onChange={(event) => updateLine(index, 'unitPriceYuan', event.target.value)} /></Field>
              <Field label={`数量（${line.unit}）*`}><Input inputMode="numeric" value={line.quantity} aria-invalid={!/^[1-9]\d*$/.test(line.quantity)} onChange={(event) => updateLine(index, 'quantity', event.target.value)} /></Field>
              <Field label="金额（元）"><Input inputMode="decimal" value={line.amountYuan} onChange={(event) => updateLine(index, 'amountYuan', event.target.value)} /></Field>
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-end rounded-xl bg-blue-50 px-4 py-3 text-sm"><span className="text-slate-500">预计入库总额</span><strong className="ml-3 text-blue-700">¥{draft.totalAmountYuan}</strong></div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label>{label}</Label>{children}</div>;
}
