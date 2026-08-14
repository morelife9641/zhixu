import { z } from 'zod';

export const inventoryImportSchema = z.object({
  items: z.array(z.object({
    name: z.string().trim().min(1).max(160),
    sku: z.string().trim().min(1).max(100),
    unit: z.string().trim().min(1).max(20).default('件'),
    stock: z.coerce.number().int().min(0),
    lowStockThreshold: z.coerce.number().int().min(0),
    categoryPath: z.string().trim().max(300).optional(),
  })).min(1).max(500),
});

export function normalizeCategoryPath(value: string) {
  return value.replace(/\s/g, '').replace(/[>/｜|]/g, '/');
}
