import { z } from 'zod';
import {
  findOrCreateDevPhoneUser,
  getDevPhoneAuthCode,
  isDevPhoneAuthAllowed,
} from '@/lib/auth/dev-phone';
import { signToken } from '@/lib/auth/session';

const phoneSchema = z.object({
  phone: z.string().regex(/^1[3-9]\d{9}$/),
  code: z.string().regex(/^\d{6}$/),
});

// A deliberately development-only bridge. It proves that web and mini-program
// identities resolve to the same user. Production must use SMS or WeChat phone authorization.
export async function POST(request: Request) {
  const parsed = phoneSchema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: '手机号格式不正确' }, { status: 400 });

  if (!isDevPhoneAuthAllowed(parsed.data.phone)) {
    return Response.json({ error: '手机号登录尚未配置真实校验服务' }, { status: 403 });
  }

  if (parsed.data.code !== getDevPhoneAuthCode()) {
    return Response.json({ error: '开发验证码不正确' }, { status: 400 });
  }

  const account = await findOrCreateDevPhoneUser(parsed.data.phone);

  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const token = await signToken({ user: { id: account.user.id }, expires: expires.toISOString() });
  return Response.json({
    token,
    expiresAt: expires.toISOString(),
    user: { id: account.user.id, name: account.user.name, phone: account.user.phone },
    isNew: account.isNew,
  });
}
