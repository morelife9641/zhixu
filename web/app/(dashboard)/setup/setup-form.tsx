'use client';

import { useActionState, useState } from 'react';
import { Building2, Check, Loader2, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { completeTeamSetup, type SetupState } from './actions';
import { industryOptions } from '@/lib/teams/industry';

export function SetupForm({ defaultName }: { defaultName: string }) {
  const [industry, setIndustry] = useState('apparel');
  const [state, action, pending] = useActionState<SetupState, FormData>(
    completeTeamSetup,
    {}
  );

  return (
    <form action={action} className="mt-8 space-y-8">
      <div className="space-y-2">
        <Label htmlFor="company-name">企业或门店名称</Label>
        <Input
          id="company-name"
          name="name"
          defaultValue={defaultName}
          placeholder="例如：企鹅服饰"
          minLength={2}
          maxLength={100}
          required
          className="h-11"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-slate-900">所属行业</legend>
        <p className="mt-1 text-sm text-slate-500">
          系统会据此初始化常用分类和默认业务模块，后续仍可自行修改。
        </p>
        <input type="hidden" name="industryPreset" value={industry} />
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {industryOptions.map((option) => {
            const selected = industry === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setIndustry(option.id)}
                className={`relative rounded-xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/10'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {selected && (
                  <span className="absolute right-3 top-3 flex size-5 items-center justify-center rounded-full bg-blue-600 text-white">
                    <Check className="size-3" />
                  </span>
                )}
                <p className="pr-6 text-sm font-semibold text-slate-950">{option.name}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{option.description}</p>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
        <div className="flex items-start gap-3">
          <PackageCheck className="mt-0.5 size-5 text-blue-700" />
          <div>
            <p className="text-sm font-medium text-blue-950">将自动启用库存管理</p>
            <p className="mt-1 text-xs leading-5 text-blue-800/80">
              同时创建该行业常用的三级商品分类。不会影响你之后在模块中心增减模块。
            </p>
          </div>
        </div>
      </div>

      {state.error && <p className="text-sm text-rose-600">{state.error}</p>}

      <Button type="submit" disabled={pending} size="lg" className="w-full">
        {pending ? <Loader2 className="animate-spin" /> : <Building2 />}
        {pending ? '正在创建企业空间' : '进入企业工作台'}
      </Button>
    </form>
  );
}
