'use server';

import { and, eq, isNull, ne, or, type SQL } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db/drizzle';
import {
  activityLogs,
  ActivityType,
  recruitingCandidates,
  recruitingInterviews,
  recruitingPositions,
  recruitingSettings,
} from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';

export type RecruitingActionState = { error?: string; success?: string };
const optionalText = z.string().trim().transform((value) => value || null);

const positionSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(1, '请填写职位名称').max(120),
  department: optionalText,
  employmentType: z.enum(['full_time', 'part_time', 'intern', 'contract']),
  workplace: z.enum(['onsite', 'hybrid', 'remote']),
  location: optionalText,
  headcount: z.coerce.number().int().min(1, '招聘人数至少为 1').max(999),
  status: z.enum(['draft', 'open', 'paused', 'closed']),
  description: optionalText,
});

const candidateSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  positionId: z.coerce.number().int().positive().optional().or(z.literal('')).transform((value) => value === '' ? null : value),
  name: z.string().trim().min(1, '请填写候选人姓名').max(100),
  phone: z.string().trim().max(20).transform((value) => value || null),
  email: z.string().trim().email('邮箱格式不正确').or(z.literal('')).transform((value) => value || null),
  source: z.enum(['manual', 'referral', 'job_board', 'social', 'campus', 'other']),
  stage: z.enum(['new', 'screening', 'interview', 'offer', 'hired', 'rejected']),
  currentCompany: optionalText,
  currentTitle: optionalText,
  resumeUrl: z.string().trim().url('简历链接格式不正确').or(z.literal('')).transform((value) => value || null),
  notes: optionalText,
});

const interviewSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  candidateId: z.coerce.number().int().positive(),
  positionId: z.coerce.number().int().positive().optional().or(z.literal('')).transform((value) => value === '' ? null : value),
  interviewerId: z.coerce.number().int().positive().optional().or(z.literal('')).transform((value) => value === '' ? null : value),
  scheduledAt: z.string().trim().min(1, '请选择面试时间').transform((value) => new Date(value)),
  durationMinutes: z.coerce.number().int().min(15).max(480),
  method: z.enum(['onsite', 'video', 'phone']),
  location: optionalText,
  status: z.enum(['scheduled', 'completed', 'cancelled', 'no_show']),
  feedback: optionalText,
  rating: z.coerce.number().int().min(1).max(5).optional().or(z.literal('')).transform((value) => value === '' ? null : value),
});

const settingsSchema = z.object({
  defaultInterviewDuration: z.coerce.number().int().min(15).max(480),
  defaultInterviewMethod: z.enum(['onsite', 'video', 'phone']),
  duplicatePolicy: z.enum(['phone_or_email', 'phone', 'email', 'none']),
});

async function getContext() {
  const [user, team] = await Promise.all([getUser(), getTeamForUser()]);
  if (!user || !team) throw new Error('登录状态已失效，请重新登录');
  return { user, team };
}

export async function savePosition(_state: RecruitingActionState, formData: FormData): Promise<RecruitingActionState> {
  const parsed = positionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '职位信息不完整' };
  const { user, team } = await getContext();
  const { id, ...values } = parsed.data;
  if (id) {
    const [current] = await db.select({ id: recruitingPositions.id }).from(recruitingPositions)
      .where(and(eq(recruitingPositions.id, id), eq(recruitingPositions.teamId, team.id), isNull(recruitingPositions.archivedAt))).limit(1);
    if (!current) return { error: '职位不存在或已归档' };
    await db.transaction(async (tx) => {
      await tx.update(recruitingPositions).set({ ...values, updatedAt: new Date() }).where(eq(recruitingPositions.id, id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_RECRUITING_POSITION, source: 'web', detail: `更新招聘职位《${values.title}》` });
    });
  } else {
    await db.transaction(async (tx) => {
      await tx.insert(recruitingPositions).values({ ...values, teamId: team.id, createdBy: user.id, ownerId: user.id });
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_RECRUITING_POSITION, source: 'web', detail: `发布招聘职位《${values.title}》` });
    });
  }
  revalidatePath('/dashboard/recruiting');
  revalidatePath('/dashboard/activity');
  return { success: id ? '职位已更新' : '职位已创建' };
}

export async function saveCandidate(_state: RecruitingActionState, formData: FormData): Promise<RecruitingActionState> {
  const parsed = candidateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '候选人信息不完整' };
  const { user, team } = await getContext();
  const { id, ...values } = parsed.data;
  if (values.positionId) {
    const [position] = await db.select({ id: recruitingPositions.id }).from(recruitingPositions)
      .where(and(eq(recruitingPositions.id, values.positionId), eq(recruitingPositions.teamId, team.id), isNull(recruitingPositions.archivedAt))).limit(1);
    if (!position) return { error: '关联职位不存在' };
  }

  const [settings] = await db.select({ duplicatePolicy: recruitingSettings.duplicatePolicy })
    .from(recruitingSettings).where(eq(recruitingSettings.teamId, team.id)).limit(1);
  const duplicatePolicy = settings?.duplicatePolicy || 'phone_or_email';
  const duplicateChecks: SQL[] = [];
  if (values.phone && duplicatePolicy !== 'email' && duplicatePolicy !== 'none') duplicateChecks.push(eq(recruitingCandidates.phone, values.phone));
  if (values.email && duplicatePolicy !== 'phone' && duplicatePolicy !== 'none') duplicateChecks.push(eq(recruitingCandidates.email, values.email));
  if (duplicateChecks.length) {
    const [duplicate] = await db.select({ id: recruitingCandidates.id, name: recruitingCandidates.name })
      .from(recruitingCandidates)
      .where(and(
        eq(recruitingCandidates.teamId, team.id),
        isNull(recruitingCandidates.archivedAt),
        id ? ne(recruitingCandidates.id, id) : undefined,
        or(...duplicateChecks)
      )).limit(1);
    if (duplicate) return { error: `手机号或邮箱已属于候选人“${duplicate.name}”，请确认是否重复录入` };
  }
  if (id) {
    const [current] = await db.select({ id: recruitingCandidates.id }).from(recruitingCandidates)
      .where(and(eq(recruitingCandidates.id, id), eq(recruitingCandidates.teamId, team.id), isNull(recruitingCandidates.archivedAt))).limit(1);
    if (!current) return { error: '候选人不存在或已归档' };
    await db.transaction(async (tx) => {
      await tx.update(recruitingCandidates).set({ ...values, updatedAt: new Date() }).where(eq(recruitingCandidates.id, id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_RECRUITING_CANDIDATE, source: 'web', detail: `更新候选人${values.name}的招聘阶段` });
    });
  } else {
    await db.transaction(async (tx) => {
      await tx.insert(recruitingCandidates).values({ ...values, teamId: team.id, createdBy: user.id });
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_RECRUITING_CANDIDATE, source: 'web', detail: `新增候选人${values.name}` });
    });
  }
  revalidatePath('/dashboard/recruiting');
  revalidatePath('/dashboard/activity');
  return { success: id ? '候选人已更新' : '候选人已添加' };
}

export async function saveInterview(_state: RecruitingActionState, formData: FormData): Promise<RecruitingActionState> {
  const parsed = interviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '面试信息不完整' };
  const { user, team } = await getContext();
  const { id, ...values } = parsed.data;
  const [candidate] = await db.select({ id: recruitingCandidates.id, name: recruitingCandidates.name, positionId: recruitingCandidates.positionId }).from(recruitingCandidates)
    .where(and(eq(recruitingCandidates.id, values.candidateId), eq(recruitingCandidates.teamId, team.id), isNull(recruitingCandidates.archivedAt))).limit(1);
  if (!candidate) return { error: '候选人不存在' };
  const positionId = values.positionId || candidate.positionId;
  if (values.interviewerId && !team.teamMembers.some((member) => member.user.id === values.interviewerId)) return { error: '面试官不属于当前企业' };
  if (id) {
    const [current] = await db.select({ id: recruitingInterviews.id }).from(recruitingInterviews)
      .where(and(eq(recruitingInterviews.id, id), eq(recruitingInterviews.teamId, team.id))).limit(1);
    if (!current) return { error: '面试安排不存在' };
    await db.transaction(async (tx) => {
      await tx.update(recruitingInterviews).set({ ...values, positionId, updatedAt: new Date() }).where(eq(recruitingInterviews.id, id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_RECRUITING_INTERVIEW, source: 'web', detail: `更新${candidate.name}的面试安排` });
    });
  } else {
    await db.transaction(async (tx) => {
      await tx.insert(recruitingInterviews).values({ ...values, positionId, teamId: team.id, createdBy: user.id });
      await tx.update(recruitingCandidates).set({ stage: 'interview', updatedAt: new Date() }).where(eq(recruitingCandidates.id, candidate.id));
      await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.CREATE_RECRUITING_INTERVIEW, source: 'web', detail: `为候选人${candidate.name}安排面试` });
    });
  }
  revalidatePath('/dashboard/recruiting');
  revalidatePath('/dashboard/activity');
  return { success: id ? '面试安排已更新' : '面试已安排' };
}

export async function saveRecruitingSettings(_state: RecruitingActionState, formData: FormData): Promise<RecruitingActionState> {
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || '招聘设置不正确' };
  const { user, team } = await getContext();
  await db.transaction(async (tx) => {
    await tx.insert(recruitingSettings).values({ ...parsed.data, teamId: team.id, updatedBy: user.id })
      .onConflictDoUpdate({ target: recruitingSettings.teamId, set: { ...parsed.data, updatedBy: user.id, updatedAt: new Date() } });
    await tx.insert(activityLogs).values({ teamId: team.id, userId: user.id, action: ActivityType.UPDATE_RECRUITING_SETTINGS, source: 'web', detail: '更新招聘流程设置' });
  });
  revalidatePath('/dashboard/recruiting');
  revalidatePath('/dashboard/activity');
  return { success: '招聘设置已保存' };
}
