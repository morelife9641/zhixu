import { z } from 'zod';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { db } from '@/lib/db/drizzle';
import { activityLogs, ActivityType, invitations } from '@/lib/db/schema';
import { mobileAudit } from '@/lib/audit/mobile';

const invitationSchema = z.object({ role: z.enum(['member', 'warehouse_manager']) });

let accessTokenCache: { value: string; expiresAt: number } | null = null;

async function getWechatAccessToken() {
  if (accessTokenCache && accessTokenCache.expiresAt > Date.now()) return accessTokenCache.value;
  const appId = process.env.WECHAT_MINI_APP_ID;
  const appSecret = process.env.WECHAT_MINI_APP_SECRET;
  if (!appId || !appSecret) return null;

  const url = new URL('https://api.weixin.qq.com/cgi-bin/token');
  url.searchParams.set('grant_type', 'client_credential');
  url.searchParams.set('appid', appId);
  url.searchParams.set('secret', appSecret);
  const response = await fetch(url, { cache: 'no-store' });
  const result = await response.json() as { access_token?: string; expires_in?: number; errmsg?: string };
  if (!result.access_token) throw new Error(result.errmsg || '微信 access_token 获取失败');
  accessTokenCache = { value: result.access_token, expiresAt: Date.now() + ((result.expires_in || 7200) - 300) * 1000 };
  return result.access_token;
}

async function createMiniProgramCode(inviteCode: string) {
  const accessToken = await getWechatAccessToken();
  if (!accessToken) return { dataUrl: null, error: '未配置微信小程序 AppID/Secret' };

  const response = await fetch(`https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${encodeURIComponent(accessToken)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scene: inviteCode,
      page: 'pages/invite/invite',
      check_path: false,
      env_version: process.env.WECHAT_MINI_ENV_VERSION || (process.env.NODE_ENV === 'development' ? 'develop' : 'release'),
      width: 430,
    }),
    cache: 'no-store',
  });
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const error = await response.json() as { errmsg?: string };
    return { dataUrl: null, error: error.errmsg || '微信小程序码生成失败' };
  }
  if (!response.ok) return { dataUrl: null, error: '微信小程序码生成失败' };
  const bytes = Buffer.from(await response.arrayBuffer());
  return { dataUrl: `data:image/png;base64,${bytes.toString('base64')}`, error: null };
}

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (identity.role !== 'owner') return Response.json({ error: '只有企业所有者可以邀请成员' }, { status: 403 });

  const parsed = invitationSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '邀请角色不正确' }, { status: 400 });

  const inviteCode = crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  const [invitation] = await db
    .insert(invitations)
    .values({ teamId: identity.team.id, inviteCode, role: parsed.data.role, invitedBy: identity.user.id })
    .returning();

  let qrCode = { dataUrl: null as string | null, error: null as string | null };
  try {
    qrCode = await createMiniProgramCode(inviteCode);
  } catch (error) {
    qrCode.error = error instanceof Error ? error.message : '微信小程序码生成失败';
  }
  await db.insert(activityLogs).values(mobileAudit(identity, ActivityType.INVITE_TEAM_MEMBER, `${parsed.data.role} · ${inviteCode}`));

  return Response.json({
    invitation: {
      id: invitation.id,
      inviteCode,
      role: invitation.role,
      teamName: identity.team.name,
      inviterName: identity.user.name || '企业管理员',
      qrImageDataUrl: qrCode.dataUrl,
      qrError: qrCode.error,
    },
  }, { status: 201 });
}
