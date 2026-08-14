export const moduleCatalog = [
  {
    id: 'inventory',
    name: '库存管理',
    description: '管理商品、仓库、入库和出库记录。',
    href: '/dashboard/inventory',
  },
  {
    id: 'crm',
    name: '客户管理',
    description: '沉淀客户、联系人和跟进记录。',
    href: '/dashboard/crm',
  },
  {
    id: 'recruiting',
    name: '招聘管理',
    description: '管理职位、候选人和招聘流程。',
    href: '/dashboard/recruiting',
  },
] as const;

export type ModuleId = (typeof moduleCatalog)[number]['id'];

export function isModuleId(value: string): value is ModuleId {
  return moduleCatalog.some((module) => module.id === value);
}
