import { Boxes, Check, FileScan, History } from 'lucide-react';

const events = [
  { icon: FileScan, title: '识别《夏季进货单》', meta: '张羽泽 · 刚刚' },
  { icon: Boxes, title: '9 件商品已进入库存', meta: '系统自动同步' },
  { icon: History, title: '生成入库操作记录', meta: '可以随时追溯' },
];

export function LoginShowcase() {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-center py-10 xl:py-14">
      <p className="text-[12px] font-semibold tracking-[0.12em] text-[#1764f4]">现场发生，实时归位</p>
      <h1 className="mt-6 max-w-[650px] text-[46px] font-medium leading-[1.04] tracking-[-0.055em] text-[#17191c] xl:text-[58px]">每一次业务动作，<br />都有清楚的去向。</h1>
      <p className="mt-6 max-w-[560px] text-[15px] leading-7 text-[#656971]">小程序负责现场录入，Web 负责管理与复核。两端围绕同一个企业空间持续协作。</p>

      <div className="mt-10 max-w-[640px] overflow-hidden rounded-[20px] bg-white/78 p-2 shadow-[0_24px_70px_rgba(27,45,84,.10)] backdrop-blur-xl">
        <div className="flex h-11 items-center justify-between px-3"><span className="text-[11px] font-semibold">企鹅服饰 · 今日动态</span><span className="flex items-center gap-1 text-[9px] text-emerald-600"><i className="size-1.5 rounded-full bg-emerald-500" />实时同步</span></div>
        <div className="space-y-1">{events.map((event, index) => <div key={event.title} className="grid grid-cols-[34px_1fr_20px] items-center gap-3 rounded-[12px] bg-[#f7f9fd]/90 px-3 py-3.5"><span className="flex size-8 items-center justify-center rounded-[8px] bg-[#eef5ff] text-[#1764f4]"><event.icon className="size-4" /></span><span><b className="block text-[11px] font-medium text-[#25272b]">{event.title}</b><small className="mt-1 block text-[9px] text-[#898d95]">{event.meta}</small></span><span className="flex size-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Check className="size-3" /></span><span className="sr-only">步骤 {index + 1}</span></div>)}</div>
      </div>
    </div>
  );
}
