import { useEffect, useMemo, useState } from 'react';
import { calculate } from '../core/calc';
import type { CalcInput, RegionPolicy } from '../core/types';
import { formatAge, formatCurrency, formatWan } from '../lib/format';
import { useElementWidth } from '../lib/useElementWidth';

const PAYOUT = '#b5552f';
const CONTRIBUTION = '#1f6f9e';
const INK = '#1b2430';
const MUTED = '#6b7280';
const GRID = '#dfe3dc';

interface Props {
  input: CalcInput;
  region: RegionPolicy;
  regionMap: Record<string, RegionPolicy>;
}

interface Row {
  ratio: number;
  monthly: number;
  contribution: number;
  cumulative: number;
  multiple: number;
  totalAge: number | null;
}

function defaults(region: RegionPolicy, current: number): number[] {
  const available = region.tiers.map((tier) => tier.ratio);
  const preferred = [current, 0.6, 1, 3].filter((ratio) => available.includes(ratio));
  const unique = [...new Set(preferred)];
  return unique.length >= 2 ? unique : available.slice(0, 3);
}

export function TierCompare({ input, region, regionMap }: Props) {
  const [selected, setSelected] = useState<number[]>(() => defaults(region, input.ratio));
  const { ref, width } = useElementWidth(700);

  useEffect(() => {
    setSelected(defaults(region, input.ratio));
    // Reset when the region changes; the current tier is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region.id]);

  const rows = useMemo<Row[]>(() => selected.map((ratio) => {
    const result = calculate(
      { ...input, ratio, futureRatio: ratio, monthlyPayment: undefined },
      regionMap,
    );
    const contribution = result.contributions.personalCash;
    return {
      ratio,
      monthly: result.monthly.total,
      contribution,
      cumulative: result.cumulative.toLife,
      multiple: contribution > 0 ? result.cumulative.toLife / contribution : 0,
      totalAge: result.breakEven.totalAge,
    };
  }), [selected, input, regionMap]);

  function toggle(ratio: number) {
    setSelected((previous) => {
      if (previous.includes(ratio)) {
        return previous.length <= 2 ? previous : previous.filter((item) => item !== ratio);
      }
      return [...previous, ratio].sort((a, b) => a - b);
    });
  }

  const compact = width < 560;
  const labelWidth = compact ? 42 : 52;
  const rightWidth = compact ? 64 : 78;
  const plotLeft = labelWidth + 6;
  const plotRight = Math.max(plotLeft + 40, width - rightWidth);
  const plotWidth = plotRight - plotLeft;

  const maxMonthly = Math.max(...rows.map((row) => row.monthly), 1) * 1.08;
  const maxAmount = Math.max(...rows.flatMap((row) => [row.contribution, row.cumulative]), 1) * 1.08;

  const rowA = compact ? 30 : 34;
  const rowB = compact ? 42 : 48;
  const panelATop = 36;
  const panelABody = panelATop + rows.length * rowA;
  const panelAX = panelABody + 18;
  const panelBTop = panelAX + 26;
  const panelBBody = panelBTop + 38 + rows.length * rowB;
  const panelBX = panelBBody + 18;
  const height = panelBX + 10;

  const xMonthly = (value: number) => plotLeft + (value / maxMonthly) * plotWidth;
  const xAmount = (value: number) => plotLeft + (value / maxAmount) * plotWidth;
  const amountTicks = [0, 0.5, 1].map((ratio) => maxAmount * ratio);
  const monthlyTicks = [0, 0.5, 1].map((ratio) => maxMonthly * ratio);

  return (
    <section data-testid="tier-compare" className="min-w-0 rounded-md border border-stone-300 bg-white p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-stone-900">缴费档次对照</h3>
          <p className="mt-0.5 text-xs text-stone-500">同一条件下，只改变未来缴费档次</p>
        </div>
        <p className="text-xs text-stone-500">累计领取按 {Math.round(input.lifeExpectancy)} 岁计算</p>
      </div>

      <div role="group" aria-label="选择对比档次" className="mt-3 flex flex-wrap gap-1.5">
        {region.tiers.map((tier) => {
          const active = selected.includes(tier.ratio);
          const current = Math.abs(tier.ratio - input.ratio) < 1e-9;
          return (
            <button
              key={tier.ratio}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(tier.ratio)}
              className={`rounded-full border px-3 py-2 text-xs transition-colors ${
                active
                  ? 'border-[var(--color-vermilion)] bg-[var(--color-vermilion)] text-white'
                  : 'border-stone-300 text-stone-600 hover:border-stone-500'
              }`}
            >
              {Math.round(tier.ratio * 100)}%
              {current && <span className="ml-1 text-[10px] opacity-70">当前</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-stone-500">至少保留两个档次；当前档次会在图中标出。</p>

      <div ref={ref} className="mt-2 w-full min-w-0">
        <svg
          role="img"
          aria-label={`缴费档次对比：${rows.map((row) => `${Math.round(row.ratio * 100)}% 月领 ${formatCurrency(row.monthly)} 元`).join('，')}`}
          viewBox={`0 0 ${width} ${height}`}
          className="block w-full"
        >
          <text x="0" y="14" fontSize={compact ? 11 : 12} fill={INK}>每月养老金</text>
          <text x={width} y="14" textAnchor="end" fontSize={compact ? 10 : 11} fill={MUTED}>元/月</text>
          {monthlyTicks.map((tick) => (
            <g key={`m-${tick}`}>
              <line x1={xMonthly(tick)} x2={xMonthly(tick)} y1={panelATop - 8} y2={panelABody} stroke={GRID} strokeWidth="1" />
              <text x={xMonthly(tick)} y={panelAX} textAnchor="middle" fontSize={compact ? 10 : 11} fill={MUTED}>
                {compact ? `${Math.round(tick / 1000)}k` : formatCurrency(tick)}
              </text>
            </g>
          ))}
          {rows.map((row, index) => {
            const cy = panelATop + index * rowA + rowA / 2;
            const barWidth = Math.max(2, ((row.monthly) / maxMonthly) * plotWidth);
            const labelInside = barWidth > plotWidth - 42;
            return (
              <g key={`monthly-${row.ratio}`}>
                {Math.abs(row.ratio - input.ratio) < 1e-9 && (
                  <rect x={0} y={cy - rowA / 2} width={3} height={rowA} fill={PAYOUT} />
                )}
                <text x={Math.abs(row.ratio - input.ratio) < 1e-9 ? 10 : 2} y={cy + 4} fontSize={compact ? 10 : 11} fill={INK}>
                  {Math.round(row.ratio * 100)}%
                </text>
                <rect x={plotLeft} y={cy - 5} width={barWidth} height="10" fill={PAYOUT} opacity="0.9" />
                <text
                  x={labelInside ? plotLeft + barWidth - 4 : plotLeft + barWidth + 4}
                  y={cy + 4}
                  textAnchor={labelInside ? 'end' : 'start'}
                  fontSize={compact ? 10 : 11}
                  fill={labelInside ? '#ffffff' : INK}
                >
                  {formatCurrency(row.monthly)}
                </text>
              </g>
            );
          })}

          <text x="0" y={panelBTop + 2} fontSize={compact ? 11 : 12} fill={INK}>个人累计缴费与累计领取（万元）</text>
          <g>
            <rect x={width - 150} y={panelBTop - 8} width="10" height="4" fill={CONTRIBUTION} />
            <text x={width - 135} y={panelBTop - 2} fontSize={compact ? 9 : 10} fill={MUTED}>个人累计缴费</text>
            <rect x={width - 70} y={panelBTop - 8} width="10" height="4" fill={PAYOUT} />
            <text x={width - 55} y={panelBTop - 2} fontSize={compact ? 9 : 10} fill={MUTED}>累计领取</text>
          </g>
          {amountTicks.map((tick) => (
            <g key={`a-${tick}`}>
              <line x1={xAmount(tick)} x2={xAmount(tick)} y1={panelBTop + 20} y2={panelBBody} stroke={GRID} strokeWidth="1" />
              <text x={xAmount(tick)} y={panelBX} textAnchor="middle" fontSize={compact ? 10 : 11} fill={MUTED}>
                {Math.round(tick / 10000)}
              </text>
            </g>
          ))}
          {rows.map((row, index) => {
            const cy = panelBTop + 36 + index * rowB + rowB / 2;
            const contributionWidth = Math.max(2, (row.contribution / maxAmount) * plotWidth);
            const cumulativeWidth = Math.max(2, (row.cumulative / maxAmount) * plotWidth);
            return (
              <g key={`amount-${row.ratio}`}>
                {Math.abs(row.ratio - input.ratio) < 1e-9 && (
                  <rect x={0} y={cy - rowB / 2} width={3} height={rowB} fill={PAYOUT} />
                )}
                <text x={Math.abs(row.ratio - input.ratio) < 1e-9 ? 10 : 2} y={cy + 4} fontSize={compact ? 10 : 11} fill={INK}>
                  {Math.round(row.ratio * 100)}%
                </text>
                <rect x={plotLeft} y={cy - 11} width={contributionWidth} height="9" fill={CONTRIBUTION} opacity="0.9" />
                <text x={plotLeft + contributionWidth + 4} y={cy - 3} fontSize={compact ? 9 : 10} fill={INK}>
                  {formatWan(row.contribution)}
                </text>
                <rect x={plotLeft} y={cy + 2} width={cumulativeWidth} height="9" fill={PAYOUT} opacity="0.9" />
                <text x={plotLeft + cumulativeWidth + 4} y={cy + 10} fontSize={compact ? 9 : 10} fill={INK}>
                  {formatWan(row.cumulative)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-4 w-full min-w-0 overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-xs tabular-nums">
          <thead className="text-stone-500">
            <tr>
              <th className="py-1.5 font-normal">档次</th>
              <th className="py-1.5 font-normal">每月养老金</th>
              <th className="py-1.5 font-normal">个人累计缴费</th>
              <th className="py-1.5 font-normal">到 {Math.round(input.lifeExpectancy)} 岁累计领取</th>
              <th className="py-1.5 font-normal">领取 / 缴费</th>
              <th className="py-1.5 font-normal">全部回收</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.ratio}
                className={`border-t border-stone-100 ${Math.abs(row.ratio - input.ratio) < 1e-9 ? 'bg-stone-50' : ''}`}
              >
                <td className="py-1.5">{Math.round(row.ratio * 100)}%</td>
                <td className="py-1.5">{formatCurrency(row.monthly)}</td>
                <td className="py-1.5">{formatWan(row.contribution)}</td>
                <td className="py-1.5">{formatWan(row.cumulative)}</td>
                <td className="py-1.5">×{row.multiple.toFixed(1)}</td>
                <td className="py-1.5">{row.totalAge === null ? '—' : formatAge(row.totalAge)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs leading-5 text-stone-500">
        同一账户余额、同一缴费年限，只改变未来缴费档次；过去缴费按当前“过去平均档次”。
        “领取 / 缴费”= 到 {Math.round(input.lifeExpectancy)} 岁累计领取 ÷ 个人累计缴费。
      </p>
    </section>
  );
}
