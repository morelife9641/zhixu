import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  FileScan,
  History,
  ScanLine,
  ShieldCheck,
  Smartphone,
  UsersRound,
} from 'lucide-react';
import { ZhixuMark } from '@/components/brand/zhixu-mark';
import { GradientWaves } from '@/components/marketing/gradient-waves';
import { SpecularButton } from '@/components/marketing/specular-button';
import { WeaveVisual } from '@/components/marketing/weave-visual';

export const metadata: Metadata = {
  title: '织序｜把零散经营，织成清楚的秩序',
  description: '织序连接 Web 与微信小程序，帮助电商、实体经营者和小微企业管理库存、单据、成员权限与业务流程。',
};

const flowSteps = [
  { number: '01', icon: FileScan, title: '记录业务', description: '拍摄单据，或在小程序里手动登记现场操作。' },
  { number: '02', icon: ScanLine, title: '确认信息', description: '复核商品、规格、数量、价格和单据内容。' },
  { number: '03', icon: Boxes, title: '更新结果', description: '库存和台账同步更新，两端读取同一份数据。' },
  { number: '04', icon: History, title: '留下痕迹', description: '成员、时间和动作自动保留，随时可以追溯。' },
];

const principles = [
  { icon: Boxes, title: '从真实业务开始', description: '先解决库存、单据和人员协作，再按需增加模块。' },
  { icon: UsersRound, title: '围绕企业组织数据', description: '每个企业拥有独立空间，成员只访问被授权的内容。' },
  { icon: ShieldCheck, title: '让每个动作有结果', description: '录入不是终点，库存、记录和负责人视图会继续更新。' },
];

export default function HomePage() {
  return (
    <main className="min-h-[100dvh] overflow-x-clip bg-[#f6f8fc] text-[#17191c]">
      <header className="fixed inset-x-0 top-0 z-50 bg-white/78 backdrop-blur-xl">
        <div className="flex h-16 w-full items-center px-5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="织序官网首页">
            <ZhixuMark className="size-8 rounded-[9px] shadow-none" />
            <span className="text-[15px] font-semibold tracking-[0.08em]">织序</span>
          </Link>
          <nav className="ml-12 hidden items-center gap-8 text-[13px] text-[#60646c] md:flex" aria-label="官网导航">
            <a href="#product" className="transition-colors hover:text-black">产品</a>
            <a href="#workflow" className="transition-colors hover:text-black">工作方式</a>
            <a href="#workspace" className="transition-colors hover:text-black">双端协作</a>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/sign-in" className="hidden h-10 items-center px-3 text-[13px] font-medium text-[#4e535c] transition-colors hover:text-black sm:flex">登录</Link>
            <Link href="/sign-in" className="inline-flex h-10 items-center gap-2 rounded-[9px] bg-[#1764f4] px-4 text-[13px] font-semibold text-white shadow-[0_7px_22px_rgba(23,100,244,.22)] transition-[background-color,transform] hover:bg-[#0f50bd] active:scale-[.98]">开始使用<ArrowRight className="size-3.5" /></Link>
          </div>
        </div>
      </header>

      <section className="relative isolate flex min-h-[720px] items-center overflow-hidden pt-16 lg:min-h-[790px]">
        <div className="absolute inset-0 -z-20">
          <GradientWaves horizonColor="#8cb8ff" waveColor="#1764f4" crestColor="#e8f2ff" speed={0.16} amplitude={2.25} waveScale={0.6} swell={34} turbulence={16} fogDepth={38} brightness={0.96} opacity={1} parallaxStrength={0.22} />
        </div>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(247,249,253,.99)_0%,rgba(247,249,253,.95)_38%,rgba(247,249,253,.52)_60%,rgba(247,249,253,.02)_88%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-[#f6f8fc] to-transparent" />
        <div className="w-full px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-[820px]">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-[#1764f4]">面向小微企业的业务工作台</p>
            <h1 className="mt-7 text-[44px] font-medium leading-[1.02] tracking-[-0.055em] sm:text-[70px] lg:text-[84px]">把零散经营，<br />织成<span className="text-[#1764f4]">清楚的秩序。</span></h1>
            <p className="mt-8 max-w-[520px] text-[16px] leading-8 text-[#50545c]">让商品、单据、库存、成员和操作记录，在同一个企业空间里持续流转。</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <SpecularButton href="/sign-in" size="md" tint="#17191c" baseColor="#687182">进入织序<ArrowRight className="size-3.5" /></SpecularButton>
              <a href="#product" className="inline-flex h-11 items-center text-[13px] font-medium text-[#50545c] transition-colors hover:text-black">了解产品</a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-[#737984]">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-[#1764f4]" />小程序与 Web 同步</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-[#1764f4]" />企业数据隔离</span>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[.78fr_1.22fr] lg:gap-20">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.13em] text-[#1764f4]">不是另一套复杂 ERP</p>
            <h2 className="mt-6 max-w-[620px] text-[38px] font-medium leading-[1.08] tracking-[-0.05em] sm:text-[54px]">从每天真正发生的事情开始。</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {principles.map((item) => (
              <article key={item.title} className="flex min-h-[230px] flex-col rounded-[20px] bg-white p-6 shadow-[0_14px_40px_rgba(10,56,116,.055)]">
                <span className="flex size-10 items-center justify-center rounded-[12px] bg-[#eef5ff] text-[#1764f4]"><item.icon className="size-4" /></span>
                <div className="mt-auto pt-10"><h3 className="text-[16px] font-semibold tracking-[-.02em]">{item.title}</h3><p className="mt-3 text-[13px] leading-6 text-[#686e78]">{item.description}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="product" className="bg-[#062b5a] px-5 py-6 text-white sm:px-6 lg:px-8">
        <div className="grid min-h-[650px] overflow-hidden rounded-[28px] bg-[#0a3874] lg:grid-cols-[.78fr_1.22fr]">
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:p-14">
            <div>
              <p className="text-[12px] font-semibold tracking-[0.13em] text-[#89a9ff]">一个企业，一份业务上下文</p>
              <h2 className="mt-7 max-w-[560px] text-[40px] font-medium leading-[1.06] tracking-[-0.05em] sm:text-[56px]">数据不再散落，<br />动作自然相连。</h2>
              <p className="mt-7 max-w-[500px] text-[15px] leading-7 text-[#aebbd5]">每一次入库、出库、单据识别和成员操作，都回到同一个企业空间，成为下一步工作的依据。</p>
            </div>
            <div className="mt-14 grid grid-cols-2 gap-3 text-[12px] text-[#c7d2e9]">
              <span className="rounded-[14px] bg-white/[.055] px-4 py-4">企业空间隔离</span>
              <span className="rounded-[14px] bg-white/[.055] px-4 py-4">成员权限控制</span>
              <span className="rounded-[14px] bg-white/[.055] px-4 py-4">库存实时同步</span>
              <span className="rounded-[14px] bg-white/[.055] px-4 py-4">操作完整留痕</span>
            </div>
          </div>
          <div className="min-h-[500px] lg:min-h-0"><WeaveVisual /></div>
        </div>
      </section>

      <section id="workflow" className="bg-white px-5 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div><p className="text-[12px] font-semibold tracking-[0.13em] text-[#1764f4]">工作方式</p><h2 className="mt-6 text-[38px] font-medium leading-[1.08] tracking-[-0.05em] sm:text-[54px]">录入一次，持续流转。</h2></div>
          <p className="max-w-[470px] text-[14px] leading-7 text-[#686e78]">织序不要求小企业先建立复杂流程。先记录真实动作，系统再把结果同步到需要它的位置。</p>
        </div>
        <div className="mt-14 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {flowSteps.map((step) => (
            <article key={step.number} className="flex min-h-[250px] flex-col rounded-[20px] bg-[#f5f8fd] p-6 lg:min-h-[280px]">
              <div className="flex items-center justify-between"><span className="font-mono text-[11px] text-[#9299a6]">{step.number}</span><step.icon className="size-4 text-[#1764f4]" /></div>
              <div className="mt-auto pt-14"><h3 className="text-[20px] font-semibold tracking-[-.025em]">{step.title}</h3><p className="mt-3 max-w-[260px] text-[13px] leading-6 text-[#686e78]">{step.description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section id="workspace" className="bg-[#eef3fc] px-5 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="relative min-h-[460px] overflow-hidden rounded-[26px] bg-[#1764f4] p-7 text-white sm:p-10">
            <div className="absolute -right-24 -top-24 size-80 rounded-full bg-white/20 blur-3xl" />
            <Smartphone className="relative size-6 text-white/70" />
            <div className="relative mt-28"><p className="text-[11px] font-semibold tracking-[.14em] text-white/60">现场端</p><h2 className="mt-5 text-[38px] font-medium leading-[1.08] tracking-[-.045em] sm:text-[48px]">小程序负责<br />快速完成动作。</h2><p className="mt-6 max-w-[480px] text-[14px] leading-7 text-white/72">入库、出库、盘点和单据识别，不必回到电脑前处理。</p></div>
          </article>
          <article className="relative min-h-[460px] overflow-hidden rounded-[26px] bg-[#0a3874] p-7 text-white sm:p-10">
            <div className="absolute right-10 top-10 flex gap-2"><i className="size-2 rounded-full bg-[#7098ff] shadow-[0_0_18px_#7098ff]" /><i className="size-2 rounded-full bg-[#62dfaa] shadow-[0_0_18px_#62dfaa]" /></div>
            <Boxes className="size-6 text-[#8eafff]" />
            <div className="mt-28"><p className="text-[11px] font-semibold tracking-[.14em] text-[#8eafff]">管理端</p><h2 className="mt-5 text-[38px] font-medium leading-[1.08] tracking-[-.045em] sm:text-[48px]">Web 端负责<br />看清业务结果。</h2><p className="mt-6 max-w-[480px] text-[14px] leading-7 text-[#b8c3d9]">负责人统一查看库存、成员、权限和每一次关键操作。</p></div>
          </article>
        </div>
      </section>

      <section className="bg-white px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div><p className="text-[12px] font-semibold tracking-[0.14em] text-[#1764f4]">业务有序，协作有迹</p><h2 className="mt-4 text-[36px] font-medium tracking-[-0.045em] sm:text-[50px]">从一次真实操作开始。</h2></div>
          <SpecularButton href="/sign-in" size="lg">登录织序<ArrowRight className="size-4" /></SpecularButton>
        </div>
      </section>

      <footer className="bg-white">
        <div className="flex w-full flex-col gap-4 border-t border-[#e7ebf2] px-5 py-8 text-[12px] text-[#747880] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5"><ZhixuMark className="size-7 rounded-[8px] shadow-none" /><span className="font-semibold tracking-[0.08em] text-[#17191c]">织序</span><span>面向小微企业的模块化业务管理平台</span></div>
          <Link href="/sign-in" className="font-medium hover:text-black">进入工作区</Link>
        </div>
      </footer>
    </main>
  );
}
