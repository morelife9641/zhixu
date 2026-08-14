import { getTeamMembershipForUser, getUser } from '@/lib/db/queries';

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json(null);
  const membership = await getTeamMembershipForUser();
  return Response.json({ ...user, role: membership?.role || user.role });
}
