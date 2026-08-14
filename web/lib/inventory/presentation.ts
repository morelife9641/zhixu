export function isInternalInventorySku(sku: string | null | undefined) {
  return /^OCR-\d+-\d+-/i.test(sku || '');
}

export function inventoryItemAuditLabel(item: { name: string; sku?: string | null; variant?: string | null }) {
  const product = `《${item.name}${item.variant ? `（${item.variant}）` : ''}》`;
  return item.sku && !isInternalInventorySku(item.sku) ? `${product}；SKU ${item.sku}` : product;
}

export function sanitizeInventoryActivityDetail(detail: string | null | undefined) {
  return (detail || '')
    .replace(/；SKU OCR-\d+-\d+-[^；\s]+/gi, '')
    .replace(/\bOCR-\d+-\d+-[^；\s]+/gi, '')
    .trim();
}
