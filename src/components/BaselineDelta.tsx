import type { CalcInput, CalcResult } from '../core/types';
import { formatCurrency, formatWan } from '../lib/format';

interface Props {
  current: CalcResult;
  baselineInput: CalcInput | null;
  baselineResult: CalcResult | null;
  onSet: () => void;
  onClear: () => void;
}

function signedCurrency(value: number): string {
  if (Math.abs(value) < 0.5) return '0';
  return `${value > 0 ? '+' : '−'}${formatCurrency(Math.abs(value))}`;
}

function signedWan(value: number): string {
  if (Math.abs(value) < 50) return '0';
  return `${value > 0 ? '+' : '−'}${formatWan(Math.abs(value))}`;
}

function signedDuration(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (Math.abs(value) < 0.01) return '0';
  const sign = value > 0 ? '+' : '−';
  const absolute = Math.abs(value);
  let years = Math.floor(absolute + 1e-9);
  let months = Math.round((absolute - years) * 12);
  if (months === 12) {
    years += 1;
    months = 0;
  }
  return months === 0 ? `${sign}${years} 年` : `${sign}${years} 年 ${months} 个月`;
}

export function BaselineDelta({ current, baselineInput, baselineResult, onSet, onClear }: Props) {
  if (!baselineInput || !baselineResult) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-stone-300 bg-white px-4 py-3">
        <p className="text-xs leading-5 text-stone-500">
          先锁定当前方案，再改参数，就能看到月领、累计领取和回收年龄的变化。
        </p>
        <button
          type="button"
          onClick={onSet}
          className="rounded-sm border border-stone-300 px-3 py-1.5 text-xs text-stone-700 transition-colors hover:border-stone-500"
        >
          设为对比基准
        </button>
      </div>
    );
  }

  const future = current.contributions.futurePersonalCash - baselineResult.contributions.futurePersonalCash;
  const monthly = current.monthly.total - baselineResult.monthly.total;
  const cumulative = current.cumulative.toLife - baselineResult.cumulative.toLife;
  const breakEven = current.breakEven.totalAge !== null && baselineResult.breakEven.totalAge !== null
    ? current.breakEven.totalAge - baselineResult.breakEven.totalAge
    : null;
  const unchanged = Math.abs(future) < 0.5
    && Math.abs(monthly) < 0.5
    && Math.abs(cumulative) < 50
    && (breakEven === null || Math.abs(breakEven) < 0.01);

  return (
    <div className="rounded-md border border-stone-300 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
          <span>对比基准</span>
          <span>档次 <strong className="font-medium text-stone-800">{Math.round(baselineInput.ratio * 100)}%</strong></span>
          <span>继续缴 <strong className="font-medium text-stone-800">{baselineInput.futureYears} 年</strong></span>
          <span>预期 <strong className="font-medium text-stone-800">{baselineInput.lifeExpectancy} 岁</strong></span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSet}
            className="rounded-sm border border-stone-300 px-3 py-1.5 text-xs text-stone-700 transition-colors hover:border-stone-500"
          >
            更新基准
          </button>
          <button
            type="button"
            onClick={onClear}
            className="rounded-sm border border-stone-300 px-3 py-1.5 text-xs text-stone-500 transition-colors hover:border-stone-500"
          >
            清除
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px bg-stone-200 sm:grid-cols-4">
        <div className="bg-white px-3 py-2.5">
          <dt className="text-xs text-stone-500">未来多缴</dt>
          <dd className="mt-0.5 font-serif text-base tabular-nums text-stone-900">{signedCurrency(future)}</dd>
        </div>
        <div className="bg-white px-3 py-2.5">
          <dt className="text-xs text-stone-500">每月养老金</dt>
          <dd className="mt-0.5 font-serif text-base tabular-nums text-stone-900">{signedCurrency(monthly)}</dd>
        </div>
        <div className="bg-white px-3 py-2.5">
          <dt className="text-xs text-stone-500">累计领取</dt>
          <dd className="mt-0.5 font-serif text-base tabular-nums text-stone-900">{signedWan(cumulative)}</dd>
        </div>
        <div className="bg-white px-3 py-2.5">
          <dt className="text-xs text-stone-500">全部缴费回收</dt>
          <dd className="mt-0.5 font-serif text-base tabular-nums text-stone-900">{signedDuration(breakEven)}</dd>
        </div>
      </dl>

      {unchanged && (
        <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">
          当前即基准，改一个参数试试。
        </p>
      )}
    </div>
  );
}
