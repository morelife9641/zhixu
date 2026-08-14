export type OcrTableCell = { column: number; text: string };
export type OcrTableRow = { row: number; cells: OcrTableCell[] };

export type OcrSaleLine = {
  sourceRow: number;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  amountCents: number;
  sizeBreakdown: Record<string, number>;
};

export type OcrSaleDraft = {
  customerName: string;
  orderNo: string;
  orderDate: string;
  totalAmountCents: number;
  shippingFeeCents: number;
  lines: OcrSaleLine[];
};

function clean(value: string | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function toInteger(value: string | undefined) {
  const match = clean(value).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Math.round(Number(match[0])) : 0;
}

function toCents(value: string | undefined) {
  const match = clean(value).replace(/[￥¥,]/g, '').match(/-?\d+(?:\.\d{1,2})?/);
  return match ? Math.round(Number(match[0]) * 100) : 0;
}

function rowCells(row: OcrTableRow) {
  return [...row.cells].sort((left, right) => left.column - right.column);
}

function cellAt(row: OcrTableRow, column: number | undefined) {
  if (column === undefined) return '';
  return clean(row.cells.find((cell) => cell.column === column)?.text);
}

function findLabelValue(rows: OcrTableRow[], labels: string[]) {
  for (const row of rows) {
    const cells = rowCells(row);
    for (let index = 0; index < cells.length; index += 1) {
      const text = clean(cells[index].text);
      if (!labels.some((label) => text.includes(label))) continue;
      const value = cells.slice(index + 1).map((cell) => clean(cell.text)).find(Boolean);
      if (value) return value;
    }
  }
  return '';
}

function isSizeHeader(value: string) {
  return /^(?:\d{2,3}|XS|S|M|L|XL|XXL|XXXL|均码)$/i.test(clean(value));
}

function findHeaderRow(rows: OcrTableRow[]) {
  return rows.find((row) => {
    const text = row.cells.map((cell) => clean(cell.text)).join('|');
    const hasProductColumn = ['商品编号', '商品编码', '货号', '商品名称', '货品名称', '品名', '货名']
      .some((label) => text.includes(label));
    return hasProductColumn && (text.includes('数量') || text.includes('单价')) && text.includes('金额');
  });
}

function looksLikeSku(value: string) {
  const normalized = clean(value);
  return Boolean(normalized) && !/[\u3400-\u9fff]/.test(normalized) && /^[A-Z0-9][A-Z0-9._/-]*$/i.test(normalized);
}

export function buildOcrSaleDraft(rows: OcrTableRow[]): OcrSaleDraft {
  const headerRow = findHeaderRow(rows);
  if (!headerRow) {
    return {
      customerName: findLabelValue(rows, ['客户名称', '客户']),
      orderNo: findLabelValue(rows, ['单据号', '订单号']),
      orderDate: findLabelValue(rows, ['录单日期', '日期']),
      totalAmountCents: 0,
      shippingFeeCents: 0,
      lines: [],
    };
  }

  const headers = rowCells(headerRow);
  const findColumn = (labels: string[]) => headers.find((cell) => labels.some((label) => clean(cell.text).includes(label)))?.column;
  const nameColumn = findColumn(['商品名称', '货品名称', '品名', '货名']);
  const skuColumn = findColumn(['商品编号', '商品编码', '货号']);
  const quantityColumn = findColumn(['数量']);
  const unitColumn = findColumn(['单位']);
  const unitPriceColumn = findColumn(['单价']);
  const amountColumn = findColumn(['金额']);
  const sizeColumns = headers
    .filter((cell) => cell.column > (skuColumn ?? -1) && (unitColumn === undefined || cell.column < unitColumn) && isSizeHeader(cell.text))
    .map((cell) => ({ column: cell.column, size: clean(cell.text) }));

  let shippingFeeCents = 0;
  const lines: OcrSaleLine[] = [];
  for (const row of rows.filter((candidate) => candidate.row > headerRow.row)) {
    const content = row.cells.map((cell) => clean(cell.text)).join('|');
    if (/(?:本单金额|累计金额|上次金额|备注)/.test(content)) break;

    const recognizedName = cellAt(row, nameColumn);
    const recognizedSku = cellAt(row, skuColumn);
    const name = recognizedName || (!looksLikeSku(recognizedSku) ? recognizedSku : '');
    const sku = recognizedName
      ? recognizedSku
      : looksLikeSku(recognizedSku) ? recognizedSku : '';
    const productText = name || sku;
    if (!productText) continue;
    const quantity = toInteger(cellAt(row, quantityColumn));
    const sizeBreakdown = Object.fromEntries(
      sizeColumns
        .map(({ column, size }) => [size, toInteger(cellAt(row, column))] as const)
        .filter(([, value]) => value > 0),
    );
    const sizeQuantity = Object.values(sizeBreakdown).reduce((sum, value) => sum + value, 0);
    const finalQuantity = quantity || sizeQuantity;
    const amountCents = toCents(cellAt(row, amountColumn));

    if (productText.includes('运费')) {
      shippingFeeCents += amountCents;
      continue;
    }
    if (finalQuantity <= 0) continue;

    const unitPriceCents = toCents(cellAt(row, unitPriceColumn));
    lines.push({
      sourceRow: row.row,
      name,
      sku,
      quantity: finalQuantity,
      unit: cellAt(row, unitColumn) || '件',
      unitPriceCents,
      amountCents: amountCents || unitPriceCents * finalQuantity,
      sizeBreakdown,
    });
  }

  const totalFromDocument = toCents(findLabelValue(rows, ['本单金额', '应收金额', '合计金额']));
  return {
    customerName: findLabelValue(rows, ['客户名称', '客户']),
    orderNo: findLabelValue(rows, ['单据号', '订单号']),
    orderDate: findLabelValue(rows, ['录单日期', '日期']),
    totalAmountCents: totalFromDocument || lines.reduce((sum, line) => sum + line.amountCents, 0) + shippingFeeCents,
    shippingFeeCents,
    lines,
  };
}
