import { redirect } from 'next/navigation';
import { getEnabledModuleIdsForUser, getTeamContextForUser } from '@/lib/db/queries';
import { DashboardShell } from './dashboard-shell';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [team, enabledModuleIds] = await Promise.all([
    getTeamContextForUser(),
    getEnabledModuleIdsForUser(),
  ]);
  if (!team?.industryPreset) redirect('/setup');
  return <DashboardShell teamName={team.name} initialModuleIds={enabledModuleIds}>{children}</DashboardShell>;
}
