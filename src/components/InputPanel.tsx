import { useEffect, useState } from 'react';
import type { CalcInput, RegionId, RegionPolicy } from '../core/types';
import { retirementAgeBounds } from '../core/retirement';
import { getRegion } from '../data/regions';
import { formatCurrency } from '../lib/format';

interface Props {
  value: CalcInput;
  onChange: (patch: Partial<CalcInput>) => void;
  regions: Record<'ln' | 'sh' | 'zj', RegionPolicy>;
  bare?: boolean;
}

const REGION_OPTIONS: Array<{ id: RegionId; name: string }> = [
  { id: 'ln', name: '辽宁' },
  { id: 'sh', name: '上海' },
  { id: 'zj', name: '浙江' },
  { id: 'custom', name: '其他地区（手动输入）' },
];

function ratioLabel(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

export function InputPanel({ value, onChange, regions, bare = false }: Props) {
  const [advanced, setAdvanced] = useState(false);

  useEffect(() => {
    if (!advanced) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAdvanced(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [advanced]);

  const region = value.regionId === 'custom'
    ? getRegion('custom', value.customBases ?? { pensionBase: 7000, base60: 4200 })
    : regions[value.regionId];
  const personalRate = value.identity === 'flexible'
    ? region.rates.flexibleTotal
    : region.rates.employeePersonal;
  const currentBase = region.tiers.find((t) => t.ratio === value.ratio)?.base
    ?? region.avgWage * value.ratio;
  const bounds = retirementAgeBounds(value.sex, value.birth);

  function handleRegion(id: RegionId) {
    const next = id === 'custom'
      ? getRegion('custom', value.customBases ?? { pensionBase: 7000, base60: 4200 })
      : regions[id];
    const clamp = (r: number) => (next.tiers.some((t) => t.ratio === r) ? r : 0.6);
    const ratio = clamp(value.ratio);
    const pastRatio = clamp(value.pastRatio);
    const futureRatio = clamp(value.futureRatio);
    const patch: Partial<CalcInput> = { regionId: id, ratio };
    if (pastRatio !== value.pastRatio) patch.pastRatio = pastRatio;
    if (futureRatio !== value.futureRatio) patch.futureRatio = futureRatio;
    if (id === 'custom') {
      patch.customBases = value.customBases ?? { pensionBase: 7000, base60: 4200 };
    }
    onChange(patch);
  }

  function handleTier(ratio: number) {
    const base = region.tiers.find((t) => t.ratio === ratio)?.base ?? region.avgWage * ratio;
    onChange({ ratio, monthlyPayment: base * personalRate });
  }

  return (
    <section data-testid="input-panel" className={bare ? '' : 'rounded-md border border-stone-300 bg-white p-5'}>
      {!bare && <h2 className="mb-1 font-serif text-lg text-stone-900">测算参数</h2>}
      <p className="mb-4 text-xs text-stone-500">先调核心计划，档案与假设收在下方。</p>

      <div className="space-y-4 text-sm">
        <h3 className="text-xs font-medium text-stone-500">核心计划</h3>

        <div>
          <label htmlFor="region" className="mb-1 block text-stone-500">参保地</label>
          <select
            id="region"
            value={value.regionId}
            onChange={(e) => handleRegion(e.target.value as RegionId)}
            className="w-full rounded-sm border border-stone-300 bg-white px-3 py-2"
          >
            {REGION_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>{option.name}</option>
            ))}
          </select>
        </div>

        {value.regionId === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="customPensionBase" className="mb-1 block text-stone-500">计发基数</label>
              <input
                id="customPensionBase"
                type="number"
                value={value.customBases?.pensionBase ?? 7000}
                onChange={(e) => onChange({
                  customBases: {
                    pensionBase: Number(e.target.value),
                    base60: value.customBases?.base60 ?? 4200,
                  },
                })}
                className="w-full rounded-sm border border-stone-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="customBase60" className="mb-1 block text-stone-500">60% 基数</label>
              <input
                id="customBase60"
                type="number"
                value={value.customBases?.base60 ?? 4200}
                onChange={(e) => onChange({
                  customBases: {
                    pensionBase: value.customBases?.pensionBase ?? 7000,
                    base60: Number(e.target.value),
                  },
                })}
                className="w-full rounded-sm border border-stone-300 px-3 py-2"
              />
            </div>
          </div>
        )}

        <div>
          <span className="mb-1 block text-stone-500">参保身份</span>
          <div role="group" aria-label="参保身份" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={value.identity === 'flexible'}
              onClick={() => onChange({ identity: 'flexible' })}
              className={`rounded-sm border px-3 py-2 ${value.identity === 'flexible' ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300'}`}
            >
              灵活就业
            </button>
            <button
              type="button"
              aria-pressed={value.identity === 'employee'}
              onClick={() => onChange({ identity: 'employee' })}
              className={`rounded-sm border px-3 py-2 ${value.identity === 'employee' ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300'}`}
            >
              企业职工
            </button>
          </div>
        </div>

        <div>
          <span className="mb-1 block text-stone-500">缴费档次</span>
          <div role="group" aria-label="缴费档次" className="flex flex-wrap gap-2">
            {region.tiers.map((tier) => (
              <button
                key={tier.ratio}
                type="button"
                aria-pressed={value.ratio === tier.ratio}
                onClick={() => handleTier(tier.ratio)}
                className={`rounded-full border px-3 py-2 ${value.ratio === tier.ratio ? 'border-[var(--color-vermilion)] bg-[var(--color-vermilion)] text-white' : 'border-stone-300'}`}
              >
                {ratioLabel(tier.ratio)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="monthlyPayment" className="mb-1 block text-stone-500">当前月缴（元）</label>
          <input
            id="monthlyPayment"
            type="number"
            min={0}
            step={10}
            value={Math.round(value.monthlyPayment ?? currentBase * personalRate)}
            onChange={(e) => onChange({ monthlyPayment: Number(e.target.value) })}
            className="w-full rounded-sm border border-stone-300 px-3 py-2"
          />
          <p className="mt-1 text-xs leading-4 text-stone-500">
            当前缴费基数 {formatCurrency(currentBase)} 元/月，当地 100% 基数 {formatCurrency(region.avgWage)} 元/月
          </p>
          <p className="text-xs leading-4 text-stone-500">
            {value.identity === 'flexible'
              ? '个人缴 20%：8% 入个人账户，12% 入统筹'
              : '个人缴 8% 入个人账户，单位缴 16% 入统筹'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="accountBalance" className="mb-1 block text-stone-500">个人账户余额（元）</label>
            <input
              id="accountBalance"
              type="number"
              min={0}
              step={1000}
              value={value.accountBalance}
              onChange={(e) => onChange({ accountBalance: Number(e.target.value) })}
              className="w-full rounded-sm border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="futureYears" className="mb-1 block text-stone-500">计划继续缴几年</label>
            <input
              id="futureYears"
              type="number"
              min={0}
              max={44}
              step={0.5}
              value={value.futureYears}
              onChange={(e) => onChange({ futureYears: Number(e.target.value) })}
              className="w-full rounded-sm border border-stone-300 px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label htmlFor="retirementAge" className="mb-1 block text-stone-500">
            退休年龄（政策推算 {bounds.legal.toFixed(1)} 岁）
          </label>
          <div className="flex gap-2">
            <input
              id="retirementAge"
              type="number"
              min={bounds.min}
              max={bounds.max}
              step={0.5}
              value={value.retirementAgeOverride ?? Number(bounds.legal.toFixed(2))}
              onChange={(e) => onChange({
                retirementAgeOverride: e.target.value === '' ? undefined : Number(e.target.value),
              })}
              className="w-full rounded-sm border border-stone-300 px-3 py-2"
            />
            <button
              type="button"
              onClick={() => onChange({ retirementAgeOverride: undefined })}
              className="whitespace-nowrap rounded-sm border border-stone-300 px-3 py-2"
            >
              按政策
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="lifeExpectancy" className="mb-1 block text-stone-500">
            预期寿命：{value.lifeExpectancy} 岁
          </label>
          <input
            id="lifeExpectancy"
            type="range"
            min={60}
            max={100}
            value={value.lifeExpectancy}
            onChange={(e) => onChange({ lifeExpectancy: Number(e.target.value) })}
            className="w-full"
          />
          <p className="mt-1 text-xs text-stone-500">全国人均预期寿命约 79 岁；健康预期寿命约 69 岁。</p>
        </div>

        <details className="border-t border-stone-200 pt-3">
          <summary className="cursor-pointer text-sm text-stone-500">个人档案与历史缴费</summary>
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sex" className="mb-1 block text-stone-500">性别</label>
                <select
                  id="sex"
                  value={value.sex}
                  onChange={(e) => onChange({
                    sex: e.target.value as CalcInput['sex'],
                    retirementAgeOverride: undefined,
                  })}
                  className="w-full rounded-sm border border-stone-300 bg-white px-3 py-2"
                >
                  <option value="male">男</option>
                  <option value="female55">女（原 55）</option>
                  <option value="female50">女（原 50）</option>
                </select>
              </div>
              <div>
                <label htmlFor="birth" className="mb-1 block text-stone-500">出生年月</label>
                <input
                  id="birth"
                  type="month"
                  value={value.birth}
                  onChange={(e) => onChange({ birth: e.target.value, retirementAgeOverride: undefined })}
                  className="w-full rounded-sm border border-stone-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="paidYears" className="mb-1 block text-stone-500">已缴年限</label>
                <input
                  id="paidYears"
                  type="number"
                  min={0}
                  max={44}
                  step={0.5}
                  value={value.paidYears}
                  onChange={(e) => onChange({ paidYears: Number(e.target.value) })}
                  className="w-full rounded-sm border border-stone-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="pastRatio" className="mb-1 block text-stone-500">过去平均档次</label>
                <select
                  id="pastRatio"
                  value={value.pastRatio}
                  onChange={(e) => onChange({ pastRatio: Number(e.target.value) })}
                  className="w-full rounded-sm border border-stone-300 bg-white px-3 py-2"
                >
                  {region.tiers.map((tier) => (
                    <option key={tier.ratio} value={tier.ratio}>{ratioLabel(tier.ratio)}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </details>

        <div className="flex items-center justify-between border-t border-stone-200 pt-3">
          <button
            type="button"
            onClick={() => setAdvanced(true)}
            className="text-sm text-stone-500"
          >
            高级假设
          </button>
          <span className="text-xs text-stone-500" aria-hidden="true">展开</span>
        </div>
      </div>

      {advanced && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="高级假设"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
          onClick={() => setAdvanced(false)}
        >
          <div
            className="w-full max-w-md overscroll-contain rounded-lg bg-white p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-lg text-stone-900">高级假设</h3>
              <button
                type="button"
                aria-label="关闭高级假设"
                onClick={() => setAdvanced(false)}
                className="rounded-sm border border-stone-300 px-2.5 py-1 text-xs text-stone-500"
              >
                关闭
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="futureRatio" className="mb-1 block text-sm text-stone-500">未来平均档次</label>
                <select
                  id="futureRatio"
                  value={value.futureRatio}
                  onChange={(e) => onChange({
                    futureRatio: Number(e.target.value),
                    monthlyPayment: undefined,
                  })}
                  className="w-full rounded-sm border border-stone-300 bg-white px-3 py-2"
                >
                  {region.tiers.map((tier) => (
                    <option key={tier.ratio} value={tier.ratio}>{ratioLabel(tier.ratio)}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone-500">仅用于未来缴费的平均档次；当前档次在上方选择。</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="baseGrowth" className="mb-1 block text-xs text-stone-500">计发基数年增长</label>
                  <input
                    id="baseGrowth"
                    type="number"
                    step={0.1}
                    value={(value.assumptions.baseGrowth * 100).toFixed(1)}
                    onChange={(e) => onChange({
                      assumptions: { ...value.assumptions, baseGrowth: Number(e.target.value) / 100 },
                    })}
                    className="w-full rounded-sm border border-stone-300 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label htmlFor="accountRate" className="mb-1 block text-xs text-stone-500">记账利率</label>
                  <input
                    id="accountRate"
                    type="number"
                    step={0.1}
                    value={(value.assumptions.accountRate * 100).toFixed(1)}
                    onChange={(e) => onChange({
                      assumptions: { ...value.assumptions, accountRate: Number(e.target.value) / 100 },
                    })}
                    className="w-full rounded-sm border border-stone-300 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label htmlFor="pensionAdjust" className="mb-1 block text-xs text-stone-500">养老金年调整</label>
                  <input
                    id="pensionAdjust"
                    type="number"
                    step={0.1}
                    value={(value.assumptions.pensionAdjust * 100).toFixed(1)}
                    onChange={(e) => onChange({
                      assumptions: { ...value.assumptions, pensionAdjust: Number(e.target.value) / 100 },
                    })}
                    className="w-full rounded-sm border border-stone-300 px-2 py-1.5"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
