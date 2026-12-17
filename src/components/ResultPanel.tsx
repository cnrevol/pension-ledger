import type { CalcResult } from '../core/types';
import { formatAge, formatCurrency, formatWan } from '../lib/format';

interface Props {
  result: CalcResult;
  onShare: () => void;
}

export function ResultPanel({ result, onShare }: Props) {
  const flexible = result.breakEven.pooledAge !== null;
  const short = !result.qualification.meets;

  return (
    <section className="space-y-5">
      {short && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            按当前计划，退休时缴费 {result.fundedYears.total.toFixed(1)} 年，
            低于当年最低 {result.qualification.minimumYears} 年。
          </p>
          {result.qualification.impossible && (
            <p className="mt-1">按现行政策，到 70 岁仍无法满足最低年限，可能无法按月领取，建议咨询参保地社保经办机构。</p>
          )}
          {result.qualification.earliestQualifying && (
            <p className="mt-1">
              若继续缴至 {formatAge(result.qualification.earliestQualifying.age)}，可按月领约{' '}
              {formatCurrency(result.qualification.earliestQualifying.monthly)} 元。
            </p>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-stone-200 bg-white/80 p-5">
        <p className="text-sm text-stone-500">每月养老金</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-serif text-4xl tabular-nums text-stone-900">
            {formatCurrency(result.monthly.total)}
          </span>
          <span className="text-sm text-stone-500">元/月</span>
        </p>
        <p className="mt-2 text-sm text-stone-500">
          基础 {formatCurrency(result.monthly.basic)} + 个人账户 {formatCurrency(result.monthly.account)}
        </p>
        <p className="mt-1 text-xs text-stone-400">
          {result.retirement.date} 退休 · {formatAge(result.retirement.age)} · 数据版本 {result.region.dataVersion}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-stone-100 p-3">
          <dt className="text-stone-500">累计领取</dt>
          <dd className="mt-1 font-serif text-xl tabular-nums">{formatWan(result.cumulative.toLife)}</dd>
        </div>
        <div className="rounded-xl bg-stone-100 p-3">
          <dt className="text-stone-500">个人账户领完</dt>
          <dd className="mt-1 font-serif text-xl tabular-nums">{formatAge(result.breakEven.accountExhaustAge)}</dd>
        </div>
        {flexible && result.breakEven.pooledAge !== null && (
          <div className="rounded-xl bg-stone-100 p-3">
            <dt className="text-stone-500">统筹回收</dt>
            <dd className="mt-1 font-serif text-xl tabular-nums">{formatAge(result.breakEven.pooledAge)}</dd>
          </div>
        )}
        {flexible && result.breakEven.totalAge !== null && (
          <div className="rounded-xl bg-stone-100 p-3">
            <dt className="text-stone-500">全部缴费回收</dt>
            <dd className="mt-1 font-serif text-xl tabular-nums">{formatAge(result.breakEven.totalAge)}</dd>
          </div>
        )}
        {!flexible && (
          <div className="col-span-2 rounded-xl bg-stone-100 p-3">
            <dt className="text-stone-500">个人缴费</dt>
            <dd className="mt-1 text-stone-700">个人缴费全部在账户内，可继承；单位缴纳部分进入统筹。</dd>
          </div>
        )}
        <div className="rounded-xl bg-stone-100 p-3">
          <dt className="text-stone-500">多活一年值</dt>
          <dd className="mt-1 font-serif text-xl tabular-nums">{formatCurrency(result.cumulative.valuePerExtraYear)}</dd>
        </div>
        <div className="rounded-xl bg-stone-100 p-3">
          <dt className="text-stone-500">可继承余额</dt>
          <dd className="mt-1 font-serif text-xl tabular-nums">{formatCurrency(result.inheritance.atLife)}</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={onShare}
        className="w-full rounded-xl bg-[var(--color-vermilion)] px-4 py-3 text-white"
      >
        生成我的测算卡片
      </button>
    </section>
  );
}
