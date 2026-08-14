import { getEnabledModuleIdsForUser } from '@/lib/db/queries';

export async function GET() {
  return Response.json({
    enabledModuleIds: await getEnabledModuleIdsForUser(),
  });
}
