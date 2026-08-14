'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  KeyRound,
  Loader2,
  Lock,
  PackageOpen,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeading } from '@/components/layout/page-heading';
import {
  deleteAccount,
  inviteTeamMember,
  updateAccount,
  updatePassword,
} from '@/app/(login)/actions';
import { updateTeamMemberRole, type RoleActionState } from './actions';

type Member = {
  id: number;
  userId: number;
  name: string | null;
  email: string;
  phone: string | null;
  role: string;
};

type SettingsProps = {
  user: { id: number; name: string | null; email: string; phone: string | null };
  team: { name: string; industryName: string; members: Member[] };
  currentRole: string;
  loading?: boolean;
};

type ActionState = { error?: string; success?: string; name?: string; phone?: string };
const roleNames: Record<string, string> = {
  owner: '企业所有者',
  warehouse_manager: '仓库管理员',
  member: '普通成员',
};

export function SettingsClient({ user, team, currentRole, loading = false }: SettingsProps) {
  const [accountState, accountAction, accountPending] = useActionState<ActionState, FormData>(updateAccount, {});
  const [passwordState, passwordAction, passwordPending] = useActionState<ActionState, FormData>(updatePassword, {});
  const [deleteState, deleteAction, deletePending] = useActionState<ActionState, FormData>(deleteAccount, {});
  const [inviteState, inviteAction, invitePending] = useActionState<ActionState, FormData>(inviteTeamMember, {});
  const [roleState, roleAction, rolePending] = useActionState<RoleActionState, FormData>(updateTeamMemberRole, {});
  const [inviteOpen, setInviteOpen] = useState(false);
  const isOwner = !loading && currentRole === 'owner';

  const tabs = [
    { id: 'company' as const, label: '企业与权限', icon: Building2 },
    { id: 'account' as const, label: '个人资料', icon: UserCog },
    { id: 'security' as const, label: '账号安全', icon: KeyRound },
  ];

  return (
    <section className="zx-page">
      <div>
        <PageHeading title="设置" description="集中管理企业空间、成员权限、个人资料与账号安全。" icon={Settings} />

        <Tabs defaultValue="company" className={`mt-5 ${loading ? 'pointer-events-none' : ''}`} aria-busy={loading}>
          <TabsList className="max-w-full overflow-x-auto">
          {tabs.map((item) => (
            <TabsTrigger
              key={item.id}
              value={item.id}
            >
              <item.icon className="size-4" />
              {item.label}
            </TabsTrigger>
          ))}
          </TabsList>

        <TabsContent value="company" className="mt-4 space-y-3">
            <Card className="overflow-hidden border-blue-900 bg-[#17233c] py-0 text-white shadow-[0_8px_24px_rgba(23,35,60,.10)]">
              <CardContent className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-400/15 font-semibold text-blue-200">
                  {team.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="font-semibold">{team.name}</p>
                    <p className="text-xs text-slate-400">{loading ? '正在同步企业与成员信息' : `${team.industryName} · ${team.members.length} 位成员`}</p>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-300">行业预设只初始化分类和默认模块，不覆盖企业后续维护的数据。</p>
                </div>
                <Button asChild size="sm" variant="outline" className="shrink-0 border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white">
                  <Link href="/dashboard/modules"><PackageOpen />管理业务模块</Link>
                </Button>
              </CardContent>
            </Card>

            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
              <Card className="gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between px-4">
                  <CardTitle className="flex items-center gap-2 text-base"><Users className="size-4" />成员与权限</CardTitle>
                  <Button type="button" size="sm" onClick={() => setInviteOpen(true)} disabled={!isOwner}><UserPlus />邀请成员</Button>
                </CardHeader>
                <CardContent className="px-4">
                  <div className="divide-y divide-slate-100">
                    {loading ? (
                      <div className="flex min-h-14 items-center gap-3 text-sm text-slate-500">
                        <span className="size-8 rounded-full bg-slate-100" />
                        企业成员返回后会在这里更新
                      </div>
                    ) : team.members.map((member) => {
                      const displayName = member.name || member.phone || member.email;
                      const editable = isOwner && member.role !== 'owner' && member.userId !== user.id;
                      return (
                        <div key={member.id} className="flex flex-col gap-2 py-2.5 first:pt-0 sm:flex-row sm:items-center">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                            {displayName.slice(0, 1)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">{displayName}{member.userId === user.id ? '（我）' : ''}</p>
                            <p className="mt-1 truncate text-xs text-slate-500">{member.phone || member.email}</p>
                          </div>
                          {editable ? (
                            <form action={roleAction} className="flex items-center gap-2">
                              <input type="hidden" name="memberId" value={member.id} />
                              <select name="role" defaultValue={member.role} className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs">
                                <option value="member">普通成员</option>
                                <option value="warehouse_manager">仓库管理员</option>
                              </select>
                              <Button type="submit" size="sm" variant="outline" disabled={rolePending}>保存</Button>
                            </form>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                              {roleNames[member.role] || member.role}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {roleState.error && <p className="mt-4 text-sm text-rose-600">{roleState.error}</p>}
                  {roleState.success && <p className="mt-4 text-sm text-emerald-700">{roleState.success}</p>}
                </CardContent>
              </Card>

              <div className="flex flex-col gap-3">
                <Card className="gap-3 py-4">
                  <CardHeader className="px-4"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4" />预设权限</CardTitle></CardHeader>
                  <CardContent className="grid gap-3 px-4 text-sm sm:grid-cols-3 lg:grid-cols-1">
                    <PermissionRow name="企业所有者" detail="全部权限、成员与模块管理" />
                    <PermissionRow name="仓库管理员" detail="商品、分类、出入库与销售" />
                    <PermissionRow name="普通成员" detail="默认只读，无需额外配置" />
                  </CardContent>
                </Card>
              </div>
            </div>
        </TabsContent>

        <TabsContent value="account" className="mt-4">
          <Card className="max-w-3xl">
            <CardHeader><CardTitle>个人资料</CardTitle></CardHeader>
            <CardContent>
              <form action={accountAction} className="space-y-5">
                <div className="space-y-2"><Label htmlFor="name">姓名</Label><Input id="name" name="name" defaultValue={accountState.name || user.name || ''} required /></div>
                <div className="space-y-2"><Label htmlFor="email">邮箱</Label><Input id="email" name="email" type="email" defaultValue={user.email} required /></div>
                <div className="space-y-2"><Label htmlFor="phone">手机号</Label><Input id="phone" name="phone" inputMode="numeric" defaultValue={accountState.phone || user.phone || ''} placeholder="例如 13800138000" /></div>
                {accountState.error && <p className="text-sm text-rose-600">{accountState.error}</p>}
                {accountState.success && <p className="text-sm text-emerald-700">资料已保存</p>}
                <Button type="submit" disabled={accountPending}>{accountPending ? <Loader2 className="animate-spin" /> : <Save />}保存个人资料</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Lock className="size-5" />修改密码</CardTitle></CardHeader>
              <CardContent>
                <form action={passwordAction} className="space-y-4">
                  <PasswordField id="current-password" name="currentPassword" label="当前密码" autoComplete="current-password" />
                  <PasswordField id="new-password" name="newPassword" label="新密码" autoComplete="new-password" />
                  <PasswordField id="confirm-password" name="confirmPassword" label="确认新密码" autoComplete="new-password" />
                  {passwordState.error && <p className="text-sm text-rose-600">{passwordState.error}</p>}
                  {passwordState.success && <p className="text-sm text-emerald-700">密码已更新</p>}
                  <Button type="submit" disabled={passwordPending}>{passwordPending && <Loader2 className="animate-spin" />}更新密码</Button>
                </form>
              </CardContent>
            </Card>
            <Card className="border-rose-200">
              <CardHeader><CardTitle className="flex items-center gap-2 text-rose-700"><Trash2 className="size-5" />删除账号</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-slate-500">删除后无法恢复。请输入密码确认此操作。</p>
                <form action={deleteAction} className="mt-4 space-y-4">
                  <PasswordField id="delete-password" name="password" label="确认密码" autoComplete="current-password" />
                  {deleteState.error && <p className="text-sm text-rose-600">{deleteState.error}</p>}
                  <Button type="submit" variant="destructive" disabled={deletePending}>{deletePending && <Loader2 className="animate-spin" />}删除账号</Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        </Tabs>
      </div>
      {inviteOpen && (
        <div className="fixed inset-0 z-[70] flex items-end bg-slate-950/45 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="邀请成员">
          <div className="w-full rounded-t-2xl bg-white shadow-[var(--zx-shadow-float)] sm:max-w-md sm:rounded-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div><h2 className="font-semibold text-slate-950">邀请成员</h2><p className="mt-1 text-xs text-slate-500">成员使用该手机号登录后即可加入企业。</p></div>
              <Button type="button" variant="ghost" size="icon" onClick={() => setInviteOpen(false)} aria-label="关闭邀请弹窗"><X /></Button>
            </div>
            <form action={inviteAction} className="space-y-4 p-5">
              <div className="space-y-2"><Label htmlFor="invite-phone">员工手机号</Label><Input id="invite-phone" name="phone" inputMode="numeric" placeholder="11 位手机号" required /></div>
              <div className="space-y-2"><Label htmlFor="invite-role">预设角色</Label><select id="invite-role" name="role" defaultValue="member" className="h-10 w-full rounded-[10px] border border-slate-200 bg-white px-3 text-sm"><option value="member">普通成员</option><option value="warehouse_manager">仓库管理员</option></select></div>
              {inviteState.error && <p className="text-sm text-rose-600">{inviteState.error}</p>}
              {inviteState.success && <p className="break-words text-sm text-emerald-700">{inviteState.success}</p>}
              <div className="grid grid-cols-2 gap-3 pt-1"><Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>取消</Button><Button type="submit" disabled={invitePending}>{invitePending && <Loader2 className="animate-spin" />}创建邀请</Button></div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function PermissionRow({ name, detail }: { name: string; detail: string }) {
  return <div><p className="font-medium text-slate-900">{name}</p><p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p></div>;
}

function PasswordField({ id, name, label, autoComplete }: { id: string; name: string; label: string; autoComplete: string }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} name={name} type="password" minLength={8} maxLength={100} autoComplete={autoComplete} required /></div>;
}
