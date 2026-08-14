import { redirect } from 'next/navigation';
import { getTeamForUser, getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { getIndustryName } from '@/lib/teams/industry';
import { SettingsClient } from './settings-client';
import { Suspense } from 'react';

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <SettingsClient
          loading
          user={{ id: 0, name: null, email: '', phone: null }}
          team={{ name: '企业信息同步中', industryName: '正在读取', members: [] }}
          currentRole="member"
        />
      }
    >
      <SettingsData />
    </Suspense>
  );
}

async function SettingsData() {
  const [user, team, membership] = await Promise.all([
    getUser(),
    getTeamForUser(),
    getTeamMembershipForUser(),
  ]);
  if (!user || !team || !membership) redirect('/sign-in');

  return (
    <SettingsClient
      user={{ id: user.id, name: user.name, email: user.email, phone: user.phone }}
      team={{
        name: team.name,
        industryName: getIndustryName(team.industryPreset),
        members: team.teamMembers.map((member) => ({
          id: member.id,
          userId: member.userId,
          name: member.user.name,
          email: member.user.email,
          phone: member.user.phone,
          role: member.role,
        })),
      }}
      currentRole={membership.role}
    />
  );
}
