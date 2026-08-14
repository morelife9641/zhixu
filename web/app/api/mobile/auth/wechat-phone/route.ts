import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { signToken } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { teamMembers, teams, users } from '@/lib/db/schema';

const codeSchema = z.object({ code: z.string().min(1) });

let cachedAccessToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(appId: string, appSecret: string) {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now()) return cachedAccessToken.value;

  const params = new URLSearchParams({ grant_type: 'client_credential', appid: appId, secret: appSecret });
  const response = await fetch(`https://api.weixin.qq.com/cgi-bin/token?${params}`);
  const payload = await response.json();
  if (!payload.access_token) throw new Error(payload.errmsg || '无法获取微信访问令牌');

  cachedAccessToken = {
    value: payload.access_token,
    expiresAt: Date.now() + Math.max((payload.expires_in - 300) * 1000, 60_000),
  };
  return cachedAccessToken.value;
}

export async function POST(request: Request) {
  const appId = process.env.WECHAT_MINI_APP_ID;
  const appSecret = process.env.WECHAT_MINI_APP_SECRET;
  if (!appId || !appSecret) {
    return Response.json({ error: '服务端尚未配置微信小程序密钥' }, { status: 503 });
  }

  const parsed = codeSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '微信手机号授权已失效，请重试' }, { status: 400 });

  try {
    const accessToken = await getAccessToken(appId, appSecret);
    const response = await fetch(`https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${accessToken}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: parsed.data.code }),
    });
    const payload = await response.json();
    const phone = payload.phone_info?.purePhoneNumber || payload.phone_info?.phoneNumber;
    if (!phone) throw new Error(payload.errmsg || '微信未返回手机号');

    const result = await db
      .select({ user: users, teamId: teamMembers.teamId, teamName: teams.name })
      .from(users)
      .innerJoin(teamMembers, eq(teamMembers.userId, users.id))
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
      .limit(1);
    const account = result[0];
    if (!account) {
      return Response.json({ error: '该手机号尚未绑定网页端账号' }, { status: 404 });
    }

    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const token = await signToken({ user: { id: account.user.id }, expires: expires.toISOString() });
    return Response.json({
      token,
      expiresAt: expires.toISOString(),
      user: { id: account.user.id, name: account.user.name, phone: account.user.phone },
      team: { id: account.teamId, name: account.teamName },
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '微信手机号登录失败' }, { status: 502 });
  }
}
