import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { CalcResult } from '../core/types';
import { formatAge, formatCurrency, formatWan } from '../lib/format';

interface Props {
  result: CalcResult;
  onShare: () => void;
  onCopyLink?: () => void;
  copied?: boolean;
  children?: ReactNode;
}

const WARNING = 'rounded-sm border border-[#d9b8b2] bg-[#fbf3f1] text-[#7a2e26]';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-3">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="mt-1 font-serif text-lg tabular-nums text-stone-900">{value}</dd>
    </div>
  );
}

export function ResultPanel({ result, onShare, onCopyLink, copied = false, children }: Props) {
  const [formulaOpen, setFormulaOpen] = useState(false);

  useEffect(() => {
    if (!formulaOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFormulaOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [formulaOpen]);
  const flexible = result.breakEven.pooledAge !== null;
  const identityLabel = result.identity === 'flexible' ? '灵活就业' : '企业职工';
  const f = result.formula;

  if (result.qualification.impossible) {
    return (
      <section data-testid="result-panel" className="min-w-0 space-y-4">
        <div role="status" className={`${WARNING} p-5 text-sm leading-6`}>
          <p className="font-medium">
            按现行政策，到 70 岁仍无法满足最低缴费年限，无法按月领取养老金。
          </p>
          <p className="mt-2">
            当前已缴 {result.fundedYears.past.toFixed(1)} 年，计划再缴 {result.fundedYears.future.toFixed(1)} 年，
            低于当年的最低缴费年限。建议咨询参保地社保经办机构，或延长缴费后重新测算。
          </p>
        </div>
        <p className="text-xs text-stone-500">数据版本 {result.region.dataVersion}，测算结果仅供参考。</p>
      </section>
    );
  }

  return (
    <section data-testid="result-panel" className="min-w-0 space-y-3">
      {result.warnings.includes('ratio-clamped') && (
        <p role="alert" className={`${WARNING} p-3 text-sm`}>
          当前月缴超出当地基数上下限，已按边界测算。
        </p>
      )}
      {result.warnings.includes('life-before-retirement') && (
        <p role="alert" className={`${WARNING} p-3 text-sm`}>
          预期寿命早于退休年龄，领取期为 0；个人账户余额可继承。
        </p>
      )}
      {!result.qualification.meets && (
        <div role="status" className={`${WARNING} p-4 text-sm`}>
          <p>
            按当前计划，退休时缴费 {result.fundedYears.total.toFixed(1)} 年，
            低于当年最低 {result.qualification.minimumYears} 年。
          </p>
          {result.qualification.earliestQualifying && (
            <p className="mt-1">
              若继续缴至 {formatAge(result.qualification.earliestQualifying.age)}，可按月领约{' '}
              {formatCurrency(result.qualification.earliestQualifying.monthly)} 元。
            </p>
          )}
        </div>
      )}

      <div className="rounded-md border border-stone-300 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs text-stone-500">每月养老金</p>
              <button
                type="button"
                aria-label="查看计算公式"
                onClick={() => setFormulaOpen(true)}
                className="grid h-7 w-7 place-items-center rounded-sm border border-stone-300 text-xs text-stone-500 transition-colors hover:border-stone-500 hover:text-stone-900"
              >
                ?
              </button>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                key={result.monthly.total}
                data-testid="monthly-total"
                aria-live="polite"
                className="value-in font-serif text-5xl tabular-nums tracking-tight text-stone-900 md:text-6xl"
              >
                {formatCurrency(result.monthly.total)}
              </span>
              <span className="text-sm text-stone-500">元/月</span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-x-5 gap-y-1 text-xs">
            <div>
              <dt className="text-stone-500">参保地</dt>
              <dd className="mt-0.5 text-stone-800">{result.region.name}</dd>
            </div>
            <div>
              <dt className="text-stone-500">身份</dt>
              <dd className="mt-0.5 text-stone-800">{identityLabel}</dd>
            </div>
            <div>
              <dt className="text-stone-500">退休</dt>
              <dd className="mt-0.5 text-stone-800">{formatAge(result.retirement.age)}</dd>
            </div>
          </dl>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-stone-600">
            活到 {Math.round(result.lifeExpectancy)} 岁，累计领取{' '}
            <span className="font-serif text-base text-stone-900">{formatWan(result.cumulative.toLife)}</span>。
          </p>
          <p data-testid="breakdown" className="mt-1 text-xs text-stone-500">
            基础 {formatCurrency(result.monthly.basic)} + 个人账户 {formatCurrency(result.monthly.account)}；
            {result.retirement.date} 起领；数据版本 {result.region.dataVersion}。
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-px border-t border-stone-200 bg-stone-200 text-xs sm:grid-cols-4">
          {flexible && result.breakEven.pooledAge !== null && (
            <div className="bg-white px-4 py-3">
              <dt className="text-stone-500">统筹回收</dt>
              <dd className="mt-0.5 text-sm text-stone-800">{formatAge(result.breakEven.pooledAge)}</dd>
            </div>
          )}
          {flexible && result.breakEven.totalAge !== null && (
            <div className="bg-white px-4 py-3">
              <dt className="text-stone-500">全部缴费回收</dt>
              <dd className="mt-0.5 text-sm text-stone-800">{formatAge(result.breakEven.totalAge)}</dd>
            </div>
          )}
          <div className="bg-white px-4 py-3">
            <dt className="text-stone-500">账户领完</dt>
            <dd className="mt-0.5 text-sm text-stone-800">{formatAge(result.breakEven.accountExhaustAge)}</dd>
          </div>
          <div className="bg-white px-4 py-3">
            <dt className="text-stone-500">多活一年</dt>
            <dd className="mt-0.5 text-sm text-stone-800">+{formatCurrency(result.cumulative.valuePerExtraYear)}</dd>
          </div>
        </dl>
      </div>

      {children}

      <dl className="grid grid-cols-2 gap-px border border-stone-300 bg-stone-300 sm:grid-cols-4">
        <Figure label="累计领取" value={formatWan(result.cumulative.toLife)} />
        <Figure label="个人累计缴费" value={formatWan(result.contributions.personalCash)} />
        <Figure label="可继承余额" value={formatCurrency(result.inheritance.atLife)} />
        <Figure label="退休时账户" value={formatWan(result.contributions.accountAtRetirement)} />
      </dl>

      {!flexible && (
        <p className="text-xs leading-5 text-stone-500">
          个人缴费全部在账户内，可继承；单位缴纳部分进入统筹。
        </p>
      )}

      <details className="rounded-md border border-stone-300 bg-white p-4">
        <summary className="cursor-pointer text-sm text-stone-500">缴费构成与继承说明</summary>
        <dl className="mt-3 space-y-2 text-sm text-stone-600">
          <div className="flex justify-between">
            <dt>当前账户余额</dt>
            <dd className="tabular-nums">{formatCurrency(result.accountBalance)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>退休时账户余额</dt>
            <dd className="tabular-nums">{formatCurrency(result.contributions.accountAtRetirement)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>个人账户养老金/月</dt>
            <dd className="tabular-nums">{formatCurrency(result.monthly.account)}</dd>
          </div>
          <div className="mt-2 border-t border-stone-100 pt-2" />
          <div className="flex justify-between">
            <dt>累计缴费 · 个人账户部分</dt>
            <dd className="tabular-nums">{formatCurrency(result.contributions.account)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{flexible ? '累计缴费 · 统筹部分' : '累计缴费 · 单位/统筹'}</dt>
            <dd className="tabular-nums">{formatCurrency(result.contributions.pooled)}</dd>
          </div>
          <div className="flex justify-between border-t border-stone-100 pt-2 font-medium text-stone-800">
            <dt>累计缴费 · 合计</dt>
            <dd className="tabular-nums">{formatCurrency(result.contributions.total)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs leading-5 text-stone-500">{result.inheritance.note}</p>
      </details>

      <div className={onCopyLink ? 'grid grid-cols-2 gap-2' : ''}>
        <button
          type="button"
          onClick={onShare}
          className="w-full rounded-sm bg-[var(--color-vermilion)] px-4 py-3 text-sm text-white transition-opacity hover:opacity-90"
        >
          生成我的测算卡片
        </button>
        {onCopyLink && (
          <button
            type="button"
            onClick={onCopyLink}
            className="w-full rounded-sm border border-stone-300 px-4 py-3 text-sm text-stone-700 transition-colors hover:border-stone-500"
          >
            {copied ? '已复制' : '复制方案链接'}
          </button>
        )}
      </div>

      {formulaOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="每月养老金计算公式"
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center"
          onClick={() => setFormulaOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-lg bg-white p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-3">
              <h3 className="font-serif text-lg text-stone-900">每月养老金怎么算出来的</h3>
              <button
                type="button"
                aria-label="关闭计算公式"
                onClick={() => setFormulaOpen(false)}
                className="rounded-sm border border-stone-300 px-2.5 py-1 text-xs text-stone-500"
              >
                关闭
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm leading-6">
              <section className="rounded-sm bg-stone-50 p-3 text-xs leading-6 text-stone-600">
                <p>
                  缴费年限 = 已缴 {f.pastYears.toFixed(2)} 年 + 计划继续缴 {f.futureYears.toFixed(2)} 年 ={' '}
                  {f.contributionYears.toFixed(2)} 年
                  {f.futureYears < f.plannedFutureYears - 0.01 && (
                    <span className="text-[#7a2e26]">
                      （原计划 {f.plannedFutureYears.toFixed(1)} 年，因距退休只有 {f.futureYears.toFixed(2)} 年而截断）
                    </span>
                  )}
                </p>
                <p>
                  平均缴费指数 = ({f.pastYears.toFixed(2)} × {(f.pastRatio * 100).toFixed(0)}% +{' '}
                  {f.futureYears.toFixed(2)} × {(f.futureRatio * 100).toFixed(0)}%) ÷{' '}
                  {f.contributionYears.toFixed(2)} = {(f.averageIndex * 100).toFixed(1)}%
                </p>
                <p>退休 {result.retirement.age.toFixed(1)} 岁 → 计发月数 {f.annuityMonths}</p>
              </section>

              <section>
                <p className="font-medium text-stone-900">基础养老金</p>
                <p className="mt-1 rounded-sm bg-stone-50 p-2 font-mono text-xs text-stone-600">
                  计发基数 × (1 + 平均缴费指数) ÷ 2 × 缴费年限 × 1%
                </p>
                <p className="mt-2 text-stone-600">
                  = {formatCurrency(f.pensionBaseAtRetirement)} × (1 + {f.averageIndex.toFixed(3)}) ÷ 2 ×{' '}
                  {f.contributionYears.toFixed(2)} × 1%
                </p>
                <p className="font-medium text-stone-900">= {formatCurrency(f.basic)} 元/月</p>
              </section>

              <section>
                <p className="font-medium text-stone-900">个人账户养老金</p>
                <p className="mt-1 rounded-sm bg-stone-50 p-2 font-mono text-xs text-stone-600">
                  退休时个人账户余额 ÷ 计发月数
                </p>
                <p className="mt-2 text-stone-600">
                  = {formatCurrency(f.accountAtRetirement)} ÷ {f.annuityMonths}
                </p>
                <p className="font-medium text-stone-900">= {formatCurrency(f.account)} 元/月</p>
              </section>

              <section className="border-t border-stone-200 pt-3">
                <p className="text-stone-900">
                  合计 = {formatCurrency(f.basic)} + {formatCurrency(f.account)} ={' '}
                  <strong>{formatCurrency(f.total)} 元/月</strong>
                </p>
              </section>

              <p className="text-xs leading-5 text-stone-500">
                计发基数已按年增长折算到退休当年；个人账户余额已按记账利率累计。增长率、记账利率和养老金年调整可在“高级假设”里修改。
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
