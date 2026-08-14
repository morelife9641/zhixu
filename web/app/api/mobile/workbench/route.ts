import { and, asc, count, desc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import {
  crmCustomers,
  inventoryItems,
  recruitingCandidates,
  recruitingInterviews,
  recruitingPositions,
  teamModules,
} from '@/lib/db/schema';
import { isCategoryPresetId } from '@/lib/inventory/category-presets';
import { isModuleId, moduleCatalog } from '@/lib/modules/registry';
import { getDefaultModulesForIndustry } from '@/lib/teams/industry';

export async function GET(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });

  const configuredModules = await db
    .select({ moduleId: teamModules.moduleId, enabled: teamModules.enabled })
    .from(teamModules)
    .where(eq(teamModules.teamId, identity.team.id));
  const fallbackModules = identity.team.industryPreset && isCategoryPresetId(identity.team.industryPreset)
    ? getDefaultModulesForIndustry(identity.team.industryPreset)
    : [];
  const enabledModuleIds = (configuredModules.length
    ? configuredModules.filter((item) => item.enabled).map((item) => item.moduleId)
    : fallbackModules
  ).filter(isModuleId);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setHours(23, 59, 59, 999);

  const [inventoryRows, customerCountRows, followUpRows, positionCountRows, candidateCountRows, interviewRows, customerRows, candidateRows] = await Promise.all([
    enabledModuleIds.includes('inventory')
      ? db.select({ stock: inventoryItems.stock, lowStockThreshold: inventoryItems.lowStockThreshold })
          .from(inventoryItems)
          .where(and(eq(inventoryItems.teamId, identity.team.id), isNull(inventoryItems.archivedAt)))
      : [],
    enabledModuleIds.includes('crm')
      ? db.select({ value: count() }).from(crmCustomers)
          .where(and(eq(crmCustomers.teamId, identity.team.id), isNull(crmCustomers.archivedAt)))
      : [],
    enabledModuleIds.includes('crm')
      ? db.select({ value: count() }).from(crmCustomers)
          .where(and(eq(crmCustomers.teamId, identity.team.id), isNull(crmCustomers.archivedAt), lte(crmCustomers.nextFollowUpAt, endOfToday)))
      : [],
    enabledModuleIds.includes('recruiting')
      ? db.select({ value: count() }).from(recruitingPositions)
          .where(and(eq(recruitingPositions.teamId, identity.team.id), eq(recruitingPositions.status, 'open'), isNull(recruitingPositions.archivedAt)))
      : [],
    enabledModuleIds.includes('recruiting')
      ? db.select({ value: count() }).from(recruitingCandidates)
          .where(and(eq(recruitingCandidates.teamId, identity.team.id), isNull(recruitingCandidates.archivedAt)))
      : [],
    enabledModuleIds.includes('recruiting')
      ? db.select({
          id: recruitingInterviews.id,
          candidateName: recruitingCandidates.name,
          positionTitle: recruitingPositions.title,
          scheduledAt: recruitingInterviews.scheduledAt,
          status: recruitingInterviews.status,
        }).from(recruitingInterviews)
          .innerJoin(recruitingCandidates, eq(recruitingCandidates.id, recruitingInterviews.candidateId))
          .leftJoin(recruitingPositions, eq(recruitingPositions.id, recruitingInterviews.positionId))
          .where(and(
            eq(recruitingInterviews.teamId, identity.team.id),
            gte(recruitingInterviews.scheduledAt, startOfToday),
            lte(recruitingInterviews.scheduledAt, endOfToday),
            or(eq(recruitingInterviews.interviewerId, identity.user.id), isNull(recruitingInterviews.interviewerId)),
          ))
          .orderBy(asc(recruitingInterviews.scheduledAt))
          .limit(8)
      : [],
    enabledModuleIds.includes('crm')
      ? db.select({ id: crmCustomers.id, name: crmCustomers.name, stage: crmCustomers.stage, nextFollowUpAt: crmCustomers.nextFollowUpAt })
          .from(crmCustomers)
          .where(and(eq(crmCustomers.teamId, identity.team.id), isNull(crmCustomers.archivedAt)))
          .orderBy(desc(crmCustomers.updatedAt))
          .limit(8)
      : [],
    enabledModuleIds.includes('recruiting')
      ? db.select({ id: recruitingCandidates.id, name: recruitingCandidates.name, stage: recruitingCandidates.stage, positionTitle: recruitingPositions.title })
          .from(recruitingCandidates)
          .leftJoin(recruitingPositions, eq(recruitingPositions.id, recruitingCandidates.positionId))
          .where(and(eq(recruitingCandidates.teamId, identity.team.id), isNull(recruitingCandidates.archivedAt)))
          .orderBy(desc(recruitingCandidates.updatedAt))
          .limit(8)
      : [],
  ]);

  return Response.json({
    team: identity.team,
    currentUser: identity.user,
    currentRole: identity.role,
    enabledModuleIds,
    modules: moduleCatalog.filter((module) => enabledModuleIds.includes(module.id)),
    summaries: {
      inventory: {
        productCount: inventoryRows.length,
        totalStock: inventoryRows.reduce((sum, item) => sum + item.stock, 0),
        lowStockCount: inventoryRows.filter((item) => item.stock <= item.lowStockThreshold).length,
      },
      crm: {
        customerCount: Number(customerCountRows[0]?.value || 0),
        dueFollowUpCount: Number(followUpRows[0]?.value || 0),
      },
      recruiting: {
        openPositionCount: Number(positionCountRows[0]?.value || 0),
        candidateCount: Number(candidateCountRows[0]?.value || 0),
        todayInterviewCount: interviewRows.length,
      },
    },
    recentCustomers: customerRows,
    recentCandidates: candidateRows,
    todayInterviews: interviewRows,
  });
}
