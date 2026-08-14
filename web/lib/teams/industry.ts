import type { ModuleId } from '@/lib/modules/registry';
import {
  categoryPresets,
  type CategoryPresetId,
} from '@/lib/inventory/category-presets';

export const industryOptions = (Object.entries(categoryPresets) as Array<
  [CategoryPresetId, (typeof categoryPresets)[CategoryPresetId]]
>).map(([id, preset]) => ({
  id,
  name: preset.name,
  description: preset.description,
}));

const defaultModulesByIndustry: Record<CategoryPresetId, ModuleId[]> = {
  apparel: ['inventory'],
  food: ['inventory'],
  retail: ['inventory'],
};

export function getDefaultModulesForIndustry(industry: CategoryPresetId) {
  return defaultModulesByIndustry[industry];
}

export function getIndustryName(industry: string | null | undefined) {
  return industryOptions.find((option) => option.id === industry)?.name || '尚未设置';
}
