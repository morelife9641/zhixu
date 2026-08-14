import 'server-only';

import { redirect } from 'next/navigation';
import { getEnabledModuleIdsForUser } from '@/lib/db/queries';
import { ModuleId } from './registry';

export async function requireEnabledModule(moduleId: ModuleId) {
  const enabledModuleIds = await getEnabledModuleIdsForUser();
  if (!enabledModuleIds.includes(moduleId)) {
    redirect('/dashboard/modules');
  }
}
