import { and, desc, eq, isNull } from 'drizzle-orm';
import { RecruitingWorkspace } from '@/components/recruiting/recruiting-workspace';
import { db } from '@/lib/db/drizzle';
import { recruitingCandidates, recruitingInterviews, recruitingPositions, recruitingSettings, users } from '@/lib/db/schema';
import { getTeamForUser } from '@/lib/db/queries';
import { requireEnabledModule } from '@/lib/modules/access';

const views = ['positions', 'candidates', 'interviews', 'settings'] as const;
type RecruitingView = (typeof views)[number];

export default async function RecruitingPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireEnabledModule('recruiting');
  const [team, params] = await Promise.all([getTeamForUser(), searchParams]);
  if (!team) return null;
  const initialView: RecruitingView = views.includes(params.view as RecruitingView) ? params.view as RecruitingView : 'positions';

  const [positionRows, candidateRows, interviewRows, settingsRows] = await Promise.all([
    db.select({
      id: recruitingPositions.id,
      title: recruitingPositions.title,
      department: recruitingPositions.department,
      employmentType: recruitingPositions.employmentType,
      workplace: recruitingPositions.workplace,
      location: recruitingPositions.location,
      headcount: recruitingPositions.headcount,
      status: recruitingPositions.status,
      description: recruitingPositions.description,
      ownerName: users.name,
      ownerPhone: users.phone,
      createdAt: recruitingPositions.createdAt,
    }).from(recruitingPositions)
      .leftJoin(users, eq(users.id, recruitingPositions.ownerId))
      .where(and(eq(recruitingPositions.teamId, team.id), isNull(recruitingPositions.archivedAt)))
      .orderBy(desc(recruitingPositions.updatedAt), desc(recruitingPositions.id)),
    db.select({
      id: recruitingCandidates.id,
      positionId: recruitingCandidates.positionId,
      positionTitle: recruitingPositions.title,
      name: recruitingCandidates.name,
      phone: recruitingCandidates.phone,
      email: recruitingCandidates.email,
      source: recruitingCandidates.source,
      stage: recruitingCandidates.stage,
      currentCompany: recruitingCandidates.currentCompany,
      currentTitle: recruitingCandidates.currentTitle,
      resumeUrl: recruitingCandidates.resumeUrl,
      notes: recruitingCandidates.notes,
      updatedAt: recruitingCandidates.updatedAt,
    }).from(recruitingCandidates)
      .leftJoin(recruitingPositions, eq(recruitingPositions.id, recruitingCandidates.positionId))
      .where(and(eq(recruitingCandidates.teamId, team.id), isNull(recruitingCandidates.archivedAt)))
      .orderBy(desc(recruitingCandidates.updatedAt), desc(recruitingCandidates.id)),
    db.select({
      id: recruitingInterviews.id,
      candidateId: recruitingInterviews.candidateId,
      candidateName: recruitingCandidates.name,
      positionId: recruitingInterviews.positionId,
      positionTitle: recruitingPositions.title,
      interviewerId: recruitingInterviews.interviewerId,
      interviewerName: users.name,
      interviewerPhone: users.phone,
      scheduledAt: recruitingInterviews.scheduledAt,
      durationMinutes: recruitingInterviews.durationMinutes,
      method: recruitingInterviews.method,
      location: recruitingInterviews.location,
      status: recruitingInterviews.status,
      feedback: recruitingInterviews.feedback,
      rating: recruitingInterviews.rating,
    }).from(recruitingInterviews)
      .innerJoin(recruitingCandidates, eq(recruitingCandidates.id, recruitingInterviews.candidateId))
      .leftJoin(recruitingPositions, eq(recruitingPositions.id, recruitingInterviews.positionId))
      .leftJoin(users, eq(users.id, recruitingInterviews.interviewerId))
      .where(eq(recruitingInterviews.teamId, team.id))
      .orderBy(desc(recruitingInterviews.scheduledAt), desc(recruitingInterviews.id)),
    db.select().from(recruitingSettings).where(eq(recruitingSettings.teamId, team.id)).limit(1),
  ]);

  const candidateCount = new Map<number, number>();
  const hiredCount = new Map<number, number>();
  candidateRows.forEach((candidate) => {
    if (!candidate.positionId) return;
    candidateCount.set(candidate.positionId, (candidateCount.get(candidate.positionId) || 0) + 1);
    if (candidate.stage === 'hired') hiredCount.set(candidate.positionId, (hiredCount.get(candidate.positionId) || 0) + 1);
  });
  const setting = settingsRows[0];

  return <RecruitingWorkspace
    initialView={initialView}
    members={team.teamMembers.map((member) => ({ id: member.user.id, name: member.user.name || member.user.phone || member.user.email, phone: member.user.phone }))}
    settings={{ defaultInterviewDuration: setting?.defaultInterviewDuration || 60, defaultInterviewMethod: setting?.defaultInterviewMethod || 'onsite', duplicatePolicy: setting?.duplicatePolicy || 'phone_or_email' }}
    positions={positionRows.map((position) => ({ ...position, ownerName: position.ownerName || position.ownerPhone, createdAt: position.createdAt.toISOString(), candidateCount: candidateCount.get(position.id) || 0, hiredCount: hiredCount.get(position.id) || 0 }))}
    candidates={candidateRows.map((candidate) => ({ ...candidate, updatedAt: candidate.updatedAt.toISOString() }))}
    interviews={interviewRows.map((interview) => ({ ...interview, interviewerName: interview.interviewerName || interview.interviewerPhone, scheduledAt: interview.scheduledAt.toISOString() }))}
  />;
}
