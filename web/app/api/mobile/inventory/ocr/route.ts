import { randomUUID } from 'crypto';
import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { isUploadedFile } from '@/lib/http/upload-file';
import { buildOcrSaleDraft } from '@/lib/inventory/ocr-sales-draft';
import { createCosClient, createOcrClient, getSignedCosUrl } from '@/lib/integrations/tencent-cloud';
import { canOperateInventory } from '@/lib/audit/mobile';

const extensionByType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/bmp': 'bmp',
};

const cellSchema = z.object({
  text: z.string(),
  row: z.number().int().nonnegative(),
  column: z.number().int().nonnegative(),
  rowEnd: z.number().int().nonnegative(),
  columnEnd: z.number().int().nonnegative(),
  confidence: z.number().optional(),
});

function unauthorized() {
  return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
}

function describeTencentError(error: unknown) {
  if (!error || typeof error !== 'object') return { code: 'UnknownError', message: '未知服务错误' };
  const details = error as { code?: unknown; message?: unknown };
  return {
    code: typeof details.code === 'string' ? details.code : 'UnknownError',
    message: typeof details.message === 'string' ? details.message : '未知服务错误',
  };
}

function toGridRows(cells: z.infer<typeof cellSchema>[]) {
  const grouped = new Map<number, Array<{ column: number; text: string }>>();
  for (const cell of cells) {
    const row = grouped.get(cell.row) ?? [];
    row.push({ column: cell.column, text: cell.text });
    grouped.set(cell.row, row);
  }
  return [...grouped.entries()]
    .sort(([left], [right]) => left - right)
    .map(([row, values]) => ({ row, cells: values.sort((left, right) => left.column - right.column) }));
}

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return unauthorized();
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有识别进货单的权限' }, { status: 403 });

  const formData = await request.formData();
  const file = formData.get('file');
  if (!isUploadedFile(file) || !extensionByType[file.type]) {
    return Response.json({ error: '表格识别仅支持 JPG、PNG 或 BMP 图片，请不要上传 WebP 或动图' }, { status: 400 });
  }
  if (file.size > 3 * 1024 * 1024) {
    return Response.json({ error: '单张图片不能超过 3MB' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const cos = createCosClient();
  let objectKey: string | undefined;
  let imageUrl: string | undefined;

  if (cos) {
    objectKey = `teams/${identity.team.id}/inventory-ocr/${randomUUID()}.${extensionByType[file.type]}`;
    try {
      await cos.client.putObject({
        Bucket: cos.bucket,
        Region: cos.region,
        Key: objectKey,
        Body: buffer,
        ContentType: file.type,
        ACL: 'private',
      });
      imageUrl = getSignedCosUrl(cos.client, cos.bucket, cos.region, objectKey, 3600);
    } catch (error) {
      console.error('[inventory/ocr] COS upload failed', error);
      return Response.json({ error: '原始图片上传失败，请检查 COS 配置' }, { status: 502 });
    }
  }

  const ocr = createOcrClient();
  if (!ocr) {
    return Response.json({ error: 'OCR 服务尚未配置，请检查腾讯云密钥和地域配置' }, { status: 503 });
  }

  try {
    const result = await ocr.RecognizeTableOCR({
      ImageBase64: buffer.toString('base64'),
      TableLanguage: 'zh',
    });
    const cells = (result.TableDetections ?? []).flatMap((table) =>
      (table.Cells ?? []).map((cell) => ({
        text: cell.Text?.trim() ?? '',
        row: cell.RowTl ?? 0,
        column: cell.ColTl ?? 0,
        rowEnd: cell.RowBr ?? cell.RowTl ?? 0,
        columnEnd: cell.ColBr ?? cell.ColTl ?? 0,
        confidence: cell.Confidence,
      })),
    ).filter((cell) => cell.text.length > 0);
    const parsedCells = cells.map((cell) => cellSchema.parse(cell));
    const rows = toGridRows(parsedCells);
    const parsedDraft = buildOcrSaleDraft(rows);
    const lines = parsedDraft.lines.flatMap((line) => {
      const sizes = Object.entries(line.sizeBreakdown);
      if (!sizes.length) return [{ ...line, sourceKey: `${line.sourceRow}-default`, variant: '' }];

      return sizes.map(([variant, quantity]) => ({
        ...line,
        sourceKey: `${line.sourceRow}-${variant}`,
        variant,
        quantity,
        amountCents: line.unitPriceCents > 0
          ? line.unitPriceCents * quantity
          : Math.round((line.amountCents * quantity) / line.quantity),
        sizeBreakdown: { [variant]: quantity },
      }));
    });
    const draft = {
      supplierName: parsedDraft.customerName,
      receiptNo: parsedDraft.orderNo,
      receiptDate: parsedDraft.orderDate,
      totalAmountCents: parsedDraft.totalAmountCents,
      shippingFeeCents: parsedDraft.shippingFeeCents,
      lines,
    };

    return Response.json({
      storage: cos ? 'cos' : 'temporary',
      objectKey,
      imageUrl,
      requestId: result.RequestId,
      angle: result.Angle ?? 0,
      tables: (result.TableDetections ?? []).map((table) => ({ type: table.Type ?? 0, titles: table.Titles ?? [] })),
      cells: parsedCells,
      rows,
      draft,
    });
  } catch (error) {
    console.error('[inventory/ocr] Tencent OCR failed', error);
    const details = describeTencentError(error);
    const errorMessage = details.code === 'FailedOperation.ImageDecodeFailed'
      ? '图片无法被表格 OCR 解析，请改用清晰的 JPG 或 PNG 图片'
      : details.code === 'FailedOperation.ImageSizeTooLarge'
        ? '图片尺寸或文件过大，请压缩后重试'
        : details.code === 'UnauthorizedOperation'
          ? '腾讯云账号没有表格 OCR 权限，请检查子账号权限'
          : '表格识别失败，请稍后重试';
    return Response.json({
      error: errorMessage,
      details: process.env.NODE_ENV === 'development' ? `${details.code}: ${details.message}` : undefined,
    }, { status: 502 });
  }
}
