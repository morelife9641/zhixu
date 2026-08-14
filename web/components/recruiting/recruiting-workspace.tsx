'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import {
  BriefcaseBusiness,
  CalendarDays,
  FileUser,
  MapPin,
  Plus,
  Search,
  Settings2,
  UserRoundSearch,
  UsersRound,
  Video,
} from 'lucide-react';
import { ModuleWorkspace } from '@/components/business/module-workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  saveCandidate,
  saveInterview,
  savePosition,
  saveRecruitingSettings,
  type RecruitingActionState,
} from '@/app/(dashboard)/dashboard/recruiting/actions';

type RecruitingView = 'positions' | 'candidates' | 'interviews' | 'settings';
type Position = { id: number; title: string; department: string | null; employmentType: string; workplace: string; location: string | null; headcount: number; status: string; description: string | null; ownerName: string | null; createdAt: string; candidateCount: number; hiredCount: number };
type Candidate = { id: number; positionId: number | null; positionTitle: string | null; name: string; phone: string | null; email: string | null; source: string; stage: string; currentCompany: string | null; currentTitle: string | null; resumeUrl: string | null; notes: string | null; updatedAt: string };
type Interview = { id: number; candidateId: number; candidateName: string; positionId: number | null; positionTitle: string | null; interviewerId: number | null; interviewerName: string | null; scheduledAt: string; durationMinutes: number; method: string; location: string | null; status: string; feedback: string | null; rating: number | null };
type Member = { id: number; name: string; phone: string | null };
type Settings = { defaultInterviewDuration: number; defaultInterviewMethod: string; duplicatePolicy: string };

const tabs = [
  { id: 'positions', label: '职位管理', icon: BriefcaseBusiness },
  { id: 'candidates', label: '简历', icon: FileUser },
  { id: 'interviews', label: '面试', icon: CalendarDays },
  { id: 'settings', label: '设置', icon: Settings2 },
] satisfies { id: RecruitingView; label: string; icon: typeof BriefcaseBusiness }[];

const positionStatus: Record<string, string> = { draft: '草稿', open: '招聘中', paused: '已暂停', closed: '已关闭' };
const employmentLabels: Record<string, string> = { full_time: '全职', part_time: '兼职', intern: '实习', contract: '合同制' };
const workplaceLabels: Record<string, string> = { onsite: '现场办公', hybrid: '混合办公', remote: '远程办公' };
const stageLabels: Record<string, string> = { new: '新简历', screening: '筛选中', interview: '面试中', offer: '待入职', hired: '已录用', rejected: '不合适' };
const sourceLabels: Record<string, string> = { manual: '手动录入', referral: '内部推荐', job_board: '招聘平台', social: '社交媒体', campus: '校园招聘', other: '其他' };
const interviewStatus: Record<string, string> = { scheduled: '待面试', completed: '已完成', cancelled: '已取消', no_show: '未到场' };
const methodLabels: Record<string, string> = { onsite: '现场面试', video: '视频面试', phone: '电话沟通' };

export function RecruitingWorkspace({ positions, candidates, interviews, members, settings, initialView }: { positions: Position[]; candidates: Candidate[]; interviews: Interview[]; members: Member[]; settings: Settings; initialView: RecruitingView }) {
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<'position' | 'candidate' | 'interview' | null>(null);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null);

  function changeView(next: RecruitingView) { setView(next); const url = new URL(window.location.href); url.searchParams.set('view', next); window.history.replaceState(window.history.state, '', url); }
  const filteredPositions = useMemo(() => positions.filter((item) => !query || [item.title, item.department, item.location].some((value) => value?.toLowerCase().includes(query.toLowerCase()))), [positions, query]);
  const filteredCandidates = useMemo(() => candidates.filter((item) => !query || [item.name, item.positionTitle, item.phone, item.currentCompany].some((value) => value?.toLowerCase().includes(query.toLowerCase()))), [candidates, query]);
  const upcomingInterviews = interviews.filter((item) => item.status === 'scheduled' && new Date(item.scheduledAt) >= new Date()).length;
  const action = view === 'settings' ? null : <Button onClick={() => { setSelectedPosition(null); setSelectedCandidate(null); setSelectedInterview(null); setDialog(view === 'positions' ? 'position' : view === 'candidates' ? 'candidate' : 'interview'); }}><Plus />{view === 'positions' ? '新增职位' : view === 'candidates' ? '添加简历' : '安排面试'}</Button>;

  return <>
    <ModuleWorkspace
      title='招聘管理'
      description='从职位开放到面试录用，用一条清晰流程管理每位候选人。'
      icon={BriefcaseBusiness}
      value={view}
      onValueChange={changeView}
      tabs={tabs}
      actions={action}
      panels={{
        positions: <PositionsPanel positions={filteredPositions} query={query} onQuery={setQuery} onEdit={(item) => { setSelectedPosition(item); setDialog('position'); }} />,
        candidates: <CandidatesPanel candidates={filteredCandidates} positions={positions} query={query} onQuery={setQuery} onEdit={(item) => { setSelectedCandidate(item); setDialog('candidate'); }} />,
        interviews: <InterviewsPanel interviews={interviews} upcoming={upcomingInterviews} onEdit={(item) => { setSelectedInterview(item); setDialog('interview'); }} />,
        settings: <RecruitingSettingsPanel settings={settings} />,
      }}
    />
    <Dialog open={dialog === 'position'} onOpenChange={(open) => !open && setDialog(null)}><DialogContent><PositionForm position={selectedPosition} onDone={() => setDialog(null)} /></DialogContent></Dialog>
    <Dialog open={dialog === 'candidate'} onOpenChange={(open) => !open && setDialog(null)}><DialogContent><CandidateForm candidate={selectedCandidate} positions={positions} onDone={() => setDialog(null)} /></DialogContent></Dialog>
    <Dialog open={dialog === 'interview'} onOpenChange={(open) => !open && setDialog(null)}><DialogContent><InterviewForm interview={selectedInterview} candidates={candidates} positions={positions} members={members} defaults={settings} onDone={() => setDialog(null)} /></DialogContent></Dialog>
  </>;
}

function PositionsPanel({ positions, query, onQuery, onEdit }: { positions: Position[]; query: string; onQuery: (value: string) => void; onEdit: (position: Position) => void }) {
  const open = positions.filter((item) => item.status === 'open').length;
  const totalCandidates = positions.reduce((sum, item) => sum + item.candidateCount, 0);
  return <div className='space-y-4'><div className='grid gap-3 sm:grid-cols-3'><Metric label='招聘中职位' value={open} icon={BriefcaseBusiness} /><Metric label='职位候选人' value={totalCandidates} icon={UsersRound} /><Metric label='已录用' value={positions.reduce((sum, item) => sum + item.hiredCount, 0)} icon={UserRoundSearch} /></div><div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'><div className='border-b border-slate-100 p-4'><div className='relative max-w-sm'><Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400' /><Input value={query} onChange={(event) => onQuery(event.target.value)} placeholder='搜索职位、部门或地点' className='pl-9' /></div></div>{positions.length ? <div className='grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-3'>{positions.map((position) => <button key={position.id} onClick={() => onEdit(position)} className='bg-white p-5 text-left transition-colors hover:bg-slate-50'><div className='flex items-start justify-between gap-4'><span className='flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700'><BriefcaseBusiness className='size-4.5' /></span><StatusBadge tone={position.status === 'open' ? 'blue' : 'slate'}>{positionStatus[position.status] || position.status}</StatusBadge></div><h3 className='mt-4 font-semibold text-slate-950'>{position.title}</h3><p className='mt-1 text-sm text-slate-500'>{position.department || '未设置部门'} · {position.headcount} 人</p><div className='mt-5 flex items-center justify-between text-xs text-slate-400'><span>{employmentLabels[position.employmentType]} · {workplaceLabels[position.workplace]}</span><span>{position.candidateCount} 份简历</span></div></button>)}</div> : <Empty title='还没有招聘职位' description='创建职位后，简历、面试和录用进度会围绕职位组织。' icon={BriefcaseBusiness} />}</div></div>;
}

function CandidatesPanel({ candidates, positions, query, onQuery, onEdit }: { candidates: Candidate[]; positions: Position[]; query: string; onQuery: (value: string) => void; onEdit: (candidate: Candidate) => void }) {
  return <div className='overflow-hidden rounded-xl bg-white shadow-[var(--zx-shadow-card)]'><div className='flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between'><div className='relative max-w-sm flex-1'><Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400' /><Input value={query} onChange={(event) => onQuery(event.target.value)} placeholder='搜索姓名、职位、手机号或公司' className='pl-9' /></div><span className='text-xs text-slate-400'>{positions.length} 个职位 · {candidates.length} 份简历</span></div>{candidates.length ? <div className='overflow-x-auto'><table className='w-full min-w-[900px] text-left text-sm'><thead className='bg-slate-50/80 text-xs text-slate-500'><tr><Th>候选人</Th><Th>应聘职位</Th><Th>当前阶段</Th><Th>来源</Th><Th>联系方式</Th><Th>更新时间</Th><Th className='text-right'>操作</Th></tr></thead><tbody className='divide-y divide-slate-100'>{candidates.map((candidate) => <tr key={candidate.id} className='hover:bg-slate-50/70'><Td><div className='font-medium text-slate-900'>{candidate.name}</div><div className='mt-1 text-xs text-slate-400'>{[candidate.currentCompany, candidate.currentTitle].filter(Boolean).join(' · ') || '未填写当前经历'}</div></Td><Td>{candidate.positionTitle || '人才库'}</Td><Td><StatusBadge tone={candidate.stage === 'hired' ? 'green' : candidate.stage === 'rejected' ? 'slate' : 'blue'}>{stageLabels[candidate.stage] || candidate.stage}</StatusBadge></Td><Td>{sourceLabels[candidate.source] || candidate.source}</Td><Td><div>{candidate.phone || '-'}</div><div className='mt-1 text-xs text-slate-400'>{candidate.email || ''}</div></Td><Td>{formatDate(candidate.updatedAt)}</Td><Td className='text-right'><Button variant='ghost' size='sm' onClick={() => onEdit(candidate)}>编辑</Button></Td></tr>)}</tbody></table></div> : <Empty title='还没有候选人' description='手动添加候选人和简历链接，并在招聘流程中持续更新阶段。' icon={FileUser} />}</div>;
}

function InterviewsPanel({ interviews, upcoming, onEdit }: { interviews: Interview[]; upcoming: number; onEdit: (interview: Interview) => void }) {
  return <div className='space-y-4'><div className='flex items-center gap-3 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800'><CalendarDays className='size-4' /><span><strong>{upcoming}</strong> 场待进行面试，面试完成后可在记录中补充评价。</span></div><div className='rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'>{interviews.length ? <div className='space-y-3'>{interviews.map((interview) => <button key={interview.id} onClick={() => onEdit(interview)} className='flex w-full flex-col gap-3 rounded-xl bg-slate-50/80 p-4 text-left transition-colors hover:bg-slate-100 sm:flex-row sm:items-center'><div className='flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white shadow-sm'><span className='text-xs text-slate-400'>{new Intl.DateTimeFormat('zh-CN', { month: 'short' }).format(new Date(interview.scheduledAt))}</span><strong className='text-lg text-slate-900'>{new Date(interview.scheduledAt).getDate()}</strong></div><div className='min-w-0 flex-1'><div className='flex flex-wrap items-center gap-2'><span className='font-semibold text-slate-950'>{interview.candidateName}</span><StatusBadge tone={interview.status === 'completed' ? 'green' : interview.status === 'scheduled' ? 'blue' : 'slate'}>{interviewStatus[interview.status] || interview.status}</StatusBadge></div><p className='mt-1 text-sm text-slate-500'>{interview.positionTitle || '未关联职位'} · {methodLabels[interview.method]}</p><div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400'><span>{formatDateTime(interview.scheduledAt)} · {interview.durationMinutes} 分钟</span>{interview.interviewerName && <span>面试官：{interview.interviewerName}</span>}{interview.location && <span>{interview.location}</span>}</div></div>{interview.rating && <div className='shrink-0 text-sm font-semibold text-amber-600'>{interview.rating} / 5</div>}</button>)}</div> : <Empty title='还没有面试安排' description='从候选人中选择一位，安排现场、视频或电话面试。' icon={CalendarDays} />}</div></div>;
}

function RecruitingSettingsPanel({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<RecruitingActionState, FormData>(saveRecruitingSettings, {});
  return <form action={action} className='max-w-3xl rounded-xl bg-white p-5 shadow-[var(--zx-shadow-card)]'><div><h3 className='font-semibold text-slate-950'>招聘流程默认设置</h3><p className='mt-1 text-sm text-slate-500'>用于减少重复录入，不会覆盖已经创建的职位、简历或面试。</p></div><div className='mt-6 grid gap-4 sm:grid-cols-2'><Field label='默认面试时长'><select name='defaultInterviewDuration' defaultValue={settings.defaultInterviewDuration} className={selectClass}><option value='30'>30 分钟</option><option value='45'>45 分钟</option><option value='60'>60 分钟</option><option value='90'>90 分钟</option></select></Field><Field label='默认面试方式'><select name='defaultInterviewMethod' defaultValue={settings.defaultInterviewMethod} className={selectClass}>{Object.entries(methodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='重复简历判断' className='sm:col-span-2'><select name='duplicatePolicy' defaultValue={settings.duplicatePolicy} className={selectClass}><option value='phone_or_email'>手机号或邮箱相同</option><option value='phone'>仅手机号相同</option><option value='email'>仅邮箱相同</option><option value='none'>不自动判断</option></select></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}{state.success && <FormMessage>{state.success}</FormMessage>}<div className='mt-6 flex justify-end'><Button disabled={pending}>{pending ? '保存中...' : '保存设置'}</Button></div></form>;
}

function PositionForm({ position, onDone }: { position: Position | null; onDone: () => void }) { const [state, action, pending] = useActionState<RecruitingActionState, FormData>(savePosition, {}); useCloseOnSuccess(state, onDone); return <form action={action}><DialogHeader><DialogTitle>{position ? '编辑职位' : '新增职位'}</DialogTitle><DialogDescription>职位是简历和面试流程的起点，也可以先保存为草稿。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='id' value={position?.id || ''} /><Field label='职位名称' required className='sm:col-span-2'><Input name='title' defaultValue={position?.title || ''} placeholder='例如 电商运营' required /></Field><Field label='部门'><Input name='department' defaultValue={position?.department || ''} placeholder='例如 运营部' /></Field><Field label='招聘人数' required><Input name='headcount' type='number' min='1' max='999' defaultValue={position?.headcount || 1} required /></Field><Field label='用工类型'><select name='employmentType' defaultValue={position?.employmentType || 'full_time'} className={selectClass}>{Object.entries(employmentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='办公方式'><select name='workplace' defaultValue={position?.workplace || 'onsite'} className={selectClass}>{Object.entries(workplaceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='工作地点'><Input name='location' defaultValue={position?.location || ''} /></Field><Field label='职位状态'><select name='status' defaultValue={position?.status || 'open'} className={selectClass}>{Object.entries(positionStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='职位描述' className='sm:col-span-2'><textarea name='description' rows={4} defaultValue={position?.description || ''} className={textareaClass} placeholder='职责、要求和补充说明' /></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存职位'}</Button></DialogFooter></form>; }

function CandidateForm({ candidate, positions, onDone }: { candidate: Candidate | null; positions: Position[]; onDone: () => void }) { const [state, action, pending] = useActionState<RecruitingActionState, FormData>(saveCandidate, {}); useCloseOnSuccess(state, onDone); return <form action={action}><DialogHeader><DialogTitle>{candidate ? '编辑候选人' : '添加简历'}</DialogTitle><DialogDescription>先录入核心信息，之后可以随招聘进展更新阶段和备注。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='id' value={candidate?.id || ''} /><Field label='姓名' required><Input name='name' defaultValue={candidate?.name || ''} required /></Field><Field label='应聘职位'><select name='positionId' defaultValue={candidate?.positionId || ''} className={selectClass}><option value=''>暂存人才库</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></Field><Field label='手机号'><Input name='phone' defaultValue={candidate?.phone || ''} /></Field><Field label='邮箱'><Input name='email' type='email' defaultValue={candidate?.email || ''} /></Field><Field label='当前公司'><Input name='currentCompany' defaultValue={candidate?.currentCompany || ''} /></Field><Field label='当前职位'><Input name='currentTitle' defaultValue={candidate?.currentTitle || ''} /></Field><Field label='简历来源'><select name='source' defaultValue={candidate?.source || 'manual'} className={selectClass}>{Object.entries(sourceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='招聘阶段'><select name='stage' defaultValue={candidate?.stage || 'new'} className={selectClass}>{Object.entries(stageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='简历链接' className='sm:col-span-2'><Input name='resumeUrl' type='url' defaultValue={candidate?.resumeUrl || ''} placeholder='https://...' /></Field><Field label='备注' className='sm:col-span-2'><textarea name='notes' rows={3} defaultValue={candidate?.notes || ''} className={textareaClass} /></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存候选人'}</Button></DialogFooter></form>; }

function InterviewForm({ interview, candidates, positions, members, defaults, onDone }: { interview: Interview | null; candidates: Candidate[]; positions: Position[]; members: Member[]; defaults: Settings; onDone: () => void }) { const [state, action, pending] = useActionState<RecruitingActionState, FormData>(saveInterview, {}); useCloseOnSuccess(state, onDone); return <form action={action}><DialogHeader><DialogTitle>{interview ? '编辑面试' : '安排面试'}</DialogTitle><DialogDescription>面试创建后，候选人会自动进入“面试中”阶段。</DialogDescription></DialogHeader><DialogBody><div className='grid gap-4 sm:grid-cols-2'><input type='hidden' name='id' value={interview?.id || ''} /><Field label='候选人' required><select name='candidateId' defaultValue={interview?.candidateId || ''} className={selectClass} required><option value='' disabled>选择候选人</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.positionTitle ? ` · ${candidate.positionTitle}` : ''}</option>)}</select></Field><Field label='关联职位'><select name='positionId' defaultValue={interview?.positionId || ''} className={selectClass}><option value=''>跟随候选人职位</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></Field><Field label='面试时间' required><Input name='scheduledAt' type='datetime-local' defaultValue={toDateTimeInput(interview?.scheduledAt)} required /></Field><Field label='时长'><select name='durationMinutes' defaultValue={interview?.durationMinutes || defaults.defaultInterviewDuration} className={selectClass}><option value='30'>30 分钟</option><option value='45'>45 分钟</option><option value='60'>60 分钟</option><option value='90'>90 分钟</option></select></Field><Field label='面试方式'><select name='method' defaultValue={interview?.method || defaults.defaultInterviewMethod} className={selectClass}>{Object.entries(methodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='面试官'><select name='interviewerId' defaultValue={interview?.interviewerId || ''} className={selectClass}><option value=''>暂不指定</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></Field><Field label='地点或会议链接' className='sm:col-span-2'><Input name='location' defaultValue={interview?.location || ''} /></Field><Field label='面试状态'><select name='status' defaultValue={interview?.status || 'scheduled'} className={selectClass}>{Object.entries(interviewStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label='评分'><select name='rating' defaultValue={interview?.rating || ''} className={selectClass}><option value=''>暂不评分</option>{[1,2,3,4,5].map((value) => <option key={value} value={value}>{value} 分</option>)}</select></Field><Field label='面试反馈' className='sm:col-span-2'><textarea name='feedback' rows={4} defaultValue={interview?.feedback || ''} className={textareaClass} /></Field></div>{state.error && <FormMessage error>{state.error}</FormMessage>}</DialogBody><DialogFooter><DialogClose asChild><Button type='button' variant='outline'>取消</Button></DialogClose><Button type='submit' disabled={pending}>{pending ? '保存中...' : '保存面试'}</Button></DialogFooter></form>; }

function useCloseOnSuccess(state: RecruitingActionState, onDone: () => void) { useEffect(() => { if (state.success) onDone(); }, [state.success, onDone]); }
function Metric({ label, value, icon: Icon }: { label: string; value: number; icon: typeof BriefcaseBusiness }) { return <div className='flex items-center gap-3 rounded-xl bg-white p-4 shadow-[var(--zx-shadow-card)]'><span className='flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700'><Icon className='size-4.5' /></span><div><p className='text-xs text-slate-500'>{label}</p><p className='mt-0.5 text-xl font-semibold text-slate-950'>{value}</p></div></div>; }
function Empty({ title, description, icon: Icon }: { title: string; description: string; icon: typeof BriefcaseBusiness }) { return <div className='flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center'><span className='flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400'><Icon className='size-5' /></span><p className='mt-4 font-medium text-slate-900'>{title}</p><p className='mt-1 max-w-md text-sm leading-6 text-slate-500'>{description}</p></div>; }
function Field({ label, required, className, children }: { label: string; required?: boolean; className?: string; children: React.ReactNode }) { return <label className={`grid gap-1.5 text-sm font-medium text-slate-700 ${className || ''}`}><span>{required && <span className='mr-1 text-red-500'>*</span>}{label}</span>{children}</label>; }
function FormMessage({ children, error }: { children: React.ReactNode; error?: boolean }) { return <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{children}</p>; }
function StatusBadge({ children, tone = 'blue' }: { children: React.ReactNode; tone?: 'blue' | 'green' | 'slate' }) { const cls = tone === 'green' ? 'bg-emerald-50 text-emerald-700' : tone === 'slate' ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-700'; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{children}</span>; }
function Th({ children, className }: { children: React.ReactNode; className?: string }) { return <th className={`px-4 py-3 font-medium ${className || ''}`}>{children}</th>; }
function Td({ children, className }: { children: React.ReactNode; className?: string }) { return <td className={`px-4 py-3.5 text-slate-600 ${className || ''}`}>{children}</td>; }
function formatDate(value: string) { return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value)); }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value)); }
function toDateTimeInput(value?: string | null) { if (!value) return ''; const date = new Date(value); const offset = date.getTimezoneOffset(); return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16); }
const selectClass = 'h-10 w-full rounded-[10px] border border-input bg-white px-3 text-sm text-slate-700 outline-none transition-shadow focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15';
const textareaClass = 'w-full rounded-[10px] border border-input bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition-shadow placeholder:text-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15';
