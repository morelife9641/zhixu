'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { signIn, signUp } from './actions';
import { ActionState } from '@/lib/auth/middleware';
import { ZhixuMark } from '@/components/brand/zhixu-mark';
import { LoginShowcase } from '@/components/auth/login-showcase';
import { Threads } from '@/components/auth/threads';
import { SpecularButton } from '@/components/marketing/specular-button';

export function Login({ mode = 'signin' }: { mode?: 'signin' | 'signup' }) {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const priceId = searchParams.get('priceId');
  const inviteId = searchParams.get('inviteId');
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    mode === 'signin' ? signIn : signUp,
    { error: '' }
  );

  return (
    <main className="grid min-h-[100dvh] overflow-hidden bg-[var(--zx-marketing-canvas)] lg:h-[100dvh] lg:grid-cols-[minmax(0,1.18fr)_minmax(420px,.82fr)]">
      <aside className="relative hidden min-h-0 overflow-hidden bg-[#edf2fb] px-10 py-7 lg:flex lg:h-full lg:flex-col xl:px-14 xl:py-8">
        <div className="absolute inset-0 opacity-[.09] [mask-image:linear-gradient(to_bottom,transparent_4%,black_20%,black_86%,transparent_100%)]">
          <Threads color={[0.09, 0.39, 0.96]} amplitude={0.7} distance={0} enableMouseInteraction />
        </div>
        <div className="zx-login-grid absolute inset-0 opacity-70" />
        <Link href="/" className="relative z-10 flex items-center gap-3"><ZhixuMark className="size-9 rounded-[9px] shadow-none" /><div><p className="text-[15px] font-semibold tracking-[0.1em] text-[#17191c]">织序</p><p className="mt-0.5 text-[10px] text-[#8a8e96]">业务有序，协作有迹</p></div></Link>
        <LoginShowcase />
        <div className="relative z-10 flex flex-wrap items-center gap-x-7 gap-y-2 pt-5 text-[10px] text-[#858991]">
          <p>模块按需组合</p><span>·</span><p>企业数据隔离</p>
          <span className="ml-auto hidden xl:inline">Web 与小程序实时协同</span>
        </div>
      </aside>

      <section className="relative flex min-h-[100dvh] items-center justify-center overflow-y-auto px-5 py-8 sm:px-8 lg:h-full lg:min-h-0 lg:py-6">
        <div className="absolute inset-x-0 top-0 flex h-16 items-center justify-between px-5 lg:px-8"><Link href="/" className="flex items-center gap-2 text-[12px] text-[#6f737b] hover:text-black"><ArrowLeft className="size-3.5" />返回官网</Link><span className="text-[10px] text-[#9a9da4]">安全连接</span></div>
        <div className="w-full max-w-[390px] pt-14">
          <div className="mb-10 flex items-center gap-3 lg:hidden"><ZhixuMark className="size-9 rounded-[9px] shadow-none" /><div><p className="text-[15px] font-semibold tracking-[0.08em] text-[#17191c]">织序</p><p className="text-[10px] text-[#929bad]">业务有序，协作有迹</p></div></div>
          <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-[#1764f4]">{mode === 'signin' ? '企业工作台' : '创建工作空间'}</p>
          <h2 className="mt-4 text-[36px] font-medium tracking-[-0.045em] text-[#17191c]">{mode === 'signin' ? '欢迎回来' : '创建织序账号'}</h2>
          <p className="mt-3 text-[14px] leading-6 text-[#6b6f77]">{mode === 'signin' ? '使用手机号和验证码进入你的企业空间。' : '创建后即可设置企业信息和业务模块。'}</p>

        <form className="mt-9 space-y-5" action={formAction}>
          <input type="hidden" name="redirect" value={redirect || ''} />
          <input type="hidden" name="priceId" value={priceId || ''} />
          <input type="hidden" name="inviteId" value={inviteId || ''} />
          {mode === 'signup' && <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={state.email}
                required
                maxLength={50}
                placeholder="用于接收账号通知"
              />
          </div>}

          <div className="space-y-2">
            <Label htmlFor="phone">手机号</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                defaultValue={state.phone}
                required
                maxLength={11}
                placeholder="请输入 11 位手机号"
              />
          </div>

          {mode === 'signin' ? <>
          <div className="space-y-2">
            <Label htmlFor="code">验证码</Label>
              <Input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                defaultValue={state.code}
                required
                maxLength={6}
                placeholder="当前开发环境请输入 123456"
              />
          </div>
          <p className="rounded-lg bg-amber-50/80 px-3 py-2.5 text-[11px] leading-5 text-amber-800">开发验证码为 123456，正式短信服务接入后会移除此提示。</p>
          </> : <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" defaultValue={state.password} required minLength={8} maxLength={100} placeholder="至少 8 位" />
          </div>}

          {state?.error && (
            <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-600">{state.error}</div>
          )}

            <SpecularButton
              type="submit"
              size="lg"
              disabled={pending}
              fullWidth
            >
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  正在登录
                </>
              ) : mode === 'signin' ? (
                '手机号登录'
              ) : (
                '注册账号'
              )}<ArrowRight className="size-4" />
            </SpecularButton>
        </form>

        {mode === 'signup' && <div className="mt-6 border-t border-border pt-6">
            <Link
              href={`/sign-in${
                redirect ? `?redirect=${redirect}` : ''
              }${priceId ? `&priceId=${priceId}` : ''}`}
              className="flex h-10 w-full items-center justify-center rounded-[10px] border border-input bg-white text-sm font-semibold text-[#3b465b] transition-colors hover:bg-slate-50"
            >
              手机号登录
            </Link>
        </div>}
          </div>
          <div className="mt-9 flex items-center justify-center gap-4 pt-5 text-[10px] text-[#979aa1]"><span>企业数据隔离</span><i className="size-0.5 rounded-full bg-[#b8bbc1]" /><span>操作可追溯</span><i className="size-0.5 rounded-full bg-[#b8bbc1]" /><span>多端同步</span></div>
        </div>
      </section>
    </main>
  );
}
