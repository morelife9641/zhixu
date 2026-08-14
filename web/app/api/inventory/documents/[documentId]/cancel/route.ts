import { getTeamMembershipForUser, getUser } from '@/lib/db/queries';
import { cancelInventoryDocument } from '@/lib/inventory/documents';

async function getDocumentId(context: { params: Promise<{ documentId: string }> }) {
  const { documentId } = await context.params;
  const id = Number(documentId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const [user, membership, documentId] = await Promise.all([
    getUser(),
    getTeamMembershipForUser(),
    getDocumentId(context),
  ]);
  if (!user || !membership) {
    return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  }
  if (membership.role !== 'owner' && membership.role !== 'warehouse_manager') {
    return Response.json({ error: '你没有取消库存单据的权限' }, { status: 403 });
  }
  if (!documentId) {
    return Response.json({ error: '库存单据编号不正确' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  try {
    const result = await cancelInventoryDocument({
      teamId: membership.teamId,
      documentId,
      cancelledBy: user.id,
      remark: typeof body.remark === 'string' ? body.remark.trim().slice(0, 500) : null,
    });
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '取消库存单据失败' },
      { status: 400 }
    );
  }
}
