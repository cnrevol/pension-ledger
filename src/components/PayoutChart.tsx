import { useMemo, useState } from "react";
import { useElementWidth } from '../lib/useElementWidth';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CalcResult } from '../core/types';
import { formatAge, formatCurrency, formatWan } from '../lib/format';

export interface ChartBox {
  width: number;
  height: number;
  minAge: number;
  maxAge: number;
  maxY: number;
}

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartMarker {
  x: number;
  label: string;
}

export interface ChartSeriesPoint {
  age: number;
  value: number;
}

export interface ChartData {
  startAge: number;
  endAge: number;
  retirement: number;
  contribution: ChartSeriesPoint[];
  payout: ChartSeriesPoint[];
  monthly: ChartSeriesPoint[];
  baselinePayout?: ChartSeriesPoint[];
}

const PAYOUT = '#b5552f';
const CONTRIBUTION = '#1f6f9e';
const INK = '#1b2430';
const MUTED = '#6b7280';
const GRID = '#dfe3dc';

export function buildChartPoints(series: Array<{ age: number; cumulative: number }>, box: ChartBox): ChartPoint[] {
  return series.map((point) => ({
    x: ((point.age - box.minAge) / (box.maxAge - box.minAge)) * box.width,
    y: box.height - (point.cumulative / box.maxY) * box.height,
  }));
}

export function buildMarkers(result: CalcResult, box: ChartBox): ChartMarker[] {
  const xForAge = (age: number) => ((age - box.minAge) / (box.maxAge - box.minAge)) * box.width;
  const markers: ChartMarker[] = [
    { x: xForAge(result.breakEven.accountExhaustAge), label: '账户领完' },
  ];
  if (result.breakEven.pooledAge !== null) {
    markers.push({ x: xForAge(result.breakEven.pooledAge), label: '统筹回收' });
  }
  if (result.breakEven.totalAge !== null) {
    markers.push({ x: xForAge(result.breakEven.totalAge), label: '全部缴费回收' });
  }
  return markers;
}

export function buildChartBox(result: CalcResult): ChartBox {
  const maxValue = Math.max(
    result.cumulative.toLife,
    result.contributions.personalCash,
    1,
  ) * 1.1;
  const firstAge = Math.max(0, Math.min(
    Math.floor(result.currentAge),
    Math.floor(result.retirement.age) - 1,
  ));
  return { width: 600, height: 240, minAge: firstAge, maxAge: 100, maxY: maxValue };
}

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function interpolate(points: ChartSeriesPoint[], age: number): number {
  if (points.length === 0) return 0;
  if (age <= points[0]!.age) return points[0]!.value;
  for (let i = 1; i < points.length; i += 1) {
    const previous = points[i - 1]!;
    const current = points[i]!;
    if (age <= current.age) {
      const span = current.age - previous.age;
      if (span <= 0) return current.value;
      return previous.value + ((age - previous.age) / span) * (current.value - previous.value);
    }
  }
  return points[points.length - 1]!.value;
}

function buildOne(result: CalcResult): ChartData {
  const startAge = Math.max(0, Math.min(
    Math.floor(result.currentAge),
    Math.floor(result.retirement.age) - 1,
  ));
  const endAge = Math.min(100, Math.max(
    Math.ceil(result.currentAge) + 10,
    Math.ceil(result.retirement.age) + 10,
    Math.ceil(result.lifeExpectancy) + 5,
  ));
  const retirement = result.retirement.age;

  const contribution: ChartSeriesPoint[] = [];
  if (result.currentAge >= retirement) {
    contribution.push(
      { age: startAge, value: result.contributions.personalCash },
      { age: endAge, value: result.contributions.personalCash },
    );
  } else {
    contribution.push(
      { age: startAge, value: result.contributions.pastPersonalCash },
      { age: retirement, value: result.contributions.personalCash },
      { age: endAge, value: result.contributions.personalCash },
    );
  }

  const payout: ChartSeriesPoint[] = [{ age: startAge, value: 0 }];
  if (startAge < retirement) payout.push({ age: retirement, value: 0 });
  for (const point of result.series) {
    if (point.age >= retirement && point.age <= endAge) {
      payout.push({ age: point.age, value: point.cumulative });
    }
  }
  if (payout[payout.length - 1]!.age < endAge) {
    payout.push({ age: endAge, value: payout[payout.length - 1]!.value });
  }

  const adjust = result.meta.assumptions.pensionAdjust;
  const monthly: ChartSeriesPoint[] = [{ age: retirement, value: result.monthly.total }];
  for (let age = Math.floor(retirement) + 1; age <= endAge; age += 1) {
    const years = Math.max(0, Math.floor(age - retirement));
    monthly.push({ age, value: result.monthly.total * Math.pow(1 + adjust, years) });
  }

  return { startAge, endAge, retirement, contribution, payout, monthly };
}

export function buildChartData(result: CalcResult, baseline: CalcResult | null = null): ChartData {
  const current = buildOne(result);
  if (!baseline) return current;
  const base = buildOne(baseline);
  return {
    ...current,
    startAge: Math.min(current.startAge, base.startAge),
    endAge: Math.max(current.endAge, base.endAge),
    baselinePayout: base.payout,
  };
}

export function PayoutChart({
  result,
  baseline = null,
}: {
  result: CalcResult;
  baseline?: CalcResult | null;
}) {
  const { ref, width } = useElementWidth();
  const [hoverAge, setHoverAge] = useState<number | null>(null);
  const data = useMemo(() => buildChartData(result, baseline), [result, baseline]);

  const height = width < 560 ? 600 : 560;
  const compact = width < 560;
  const margin = { top: 40, right: compact ? 8 : 12, bottom: 42, left: compact ? 38 : 46 };
  const plotWidth = Math.max(80, width - margin.left - margin.right);
  const plotHeight = height - margin.top - margin.bottom;
  const panel1Height = plotHeight * 0.64;
  const gap = plotHeight * 0.09;
  const panel2Height = plotHeight - panel1Height - gap;
  const panel1Top = margin.top;
  const panel1Bottom = panel1Top + panel1Height;
  const panel2Top = panel1Bottom + gap;
  const panel2Bottom = panel2Top + panel2Height;

  const yMaxCumulative = niceMax(Math.max(
    result.contributions.personalCash,
    result.cumulative.toLife,
    data.payout[data.payout.length - 1]?.value ?? 0,
    ...(data.baselinePayout?.map((point) => point.value) ?? []),
  ) * 1.12);
  const monthlyAtEnd = result.monthly.total * Math.pow(
    1 + result.meta.assumptions.pensionAdjust,
    Math.max(0, data.endAge - data.retirement),
  );
  const yMaxMonthly = niceMax(Math.max(
    result.monthly.total,
    result.cumulative.monthlyAtLife,
    monthlyAtEnd,
  ) * 1.12);

  const ageToX = (age: number) => margin.left + ((age - data.startAge) / (data.endAge - data.startAge)) * plotWidth;
  const y1 = (value: number) => panel1Bottom - (value / yMaxCumulative) * panel1Height;
  const y2 = (value: number) => panel2Bottom - (value / yMaxMonthly) * panel2Height;

  const linePath = (points: ChartSeriesPoint[], yFn: (value: number) => number) => points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${ageToX(point.age).toFixed(1)},${yFn(point.value).toFixed(1)}`)
    .join(' ');
  const areaPath = (points: ChartSeriesPoint[], yFn: (value: number) => number, baseline: number) => {
    if (points.length === 0) return '';
    return `${linePath(points, yFn)} L${ageToX(points[points.length - 1]!.age).toFixed(1)},${baseline} L${ageToX(points[0]!.age).toFixed(1)},${baseline} Z`;
  };

  const xTicks: number[] = [];
  for (let age = Math.ceil(data.startAge / 10) * 10; age <= data.endAge; age += 10) xTicks.push(age);
  if (!xTicks.includes(data.endAge)) xTicks.push(data.endAge);
  const y1Ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => yMaxCumulative * ratio);
  const y2Ticks = [0, 0.5, 1].map((ratio) => yMaxMonthly * ratio);

  const markerSpecs = [
    { age: data.retirement, label: `退休 ${formatAge(data.retirement)}`, dash: '0', stroke: INK, opacity: 0.55 },
    { age: result.breakEven.accountExhaustAge, label: `账户领完 ${formatAge(result.breakEven.accountExhaustAge)}`, dash: '5 4', stroke: MUTED, opacity: 0.8 },
    { age: result.breakEven.pooledAge ?? -1, label: result.breakEven.pooledAge === null ? '' : `统筹回收 ${formatAge(result.breakEven.pooledAge)}`, dash: '2 3', stroke: CONTRIBUTION, opacity: 0.8 },
    { age: result.lifeExpectancy, label: `预期 ${Math.round(result.lifeExpectancy)} 岁`, dash: '0', stroke: PAYOUT, opacity: 0.8 },
  ].filter((marker) => marker.label && marker.age >= data.startAge && marker.age <= data.endAge) as Array<{
    age: number;
    label: string;
    dash: string;
    stroke: string;
    opacity: number;
  }>;

  const hoverPayout = hoverAge === null ? 0 : interpolate(data.payout, hoverAge);
  const hoverContribution = hoverAge === null ? 0 : interpolate(data.contribution, hoverAge);
  const hoverMonthly = hoverAge === null || hoverAge < data.retirement
    ? 0
    : result.monthly.total * Math.pow(1 + result.meta.assumptions.pensionAdjust, Math.max(0, Math.floor(hoverAge - data.retirement)));

  function handleMove(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const age = data.startAge + ((px - margin.left) / plotWidth) * (data.endAge - data.startAge);
    setHoverAge(Math.max(data.startAge, Math.min(data.endAge, age)));
  }

  const tableAges = [
    result.currentAge,
    data.retirement,
    result.breakEven.accountExhaustAge,
    result.breakEven.pooledAge,
    result.breakEven.totalAge,
    result.lifeExpectancy,
  ]
    .filter((age): age is number => age !== null && Number.isFinite(age) && age >= data.startAge && age <= data.endAge)
    .filter((age, index, list) => list.findIndex((item) => Math.abs(item - age) < 0.05) === index)
    .sort((a, b) => a - b);

  const tooltipX = hoverAge === null ? 0 : Math.max(margin.left, Math.min(width - 178, ageToX(hoverAge) + 12));

  return (
    <div ref={ref} data-testid="chart" className="rounded-md border border-stone-300 bg-white p-3 md:p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-stone-900">一生的养老金账本</h3>
          <p className="mt-0.5 text-xs text-stone-500">
            从当前年龄到 {data.endAge} 岁；累计领取与个人累计缴费的交点即缴费回收年龄
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: PAYOUT }} />
            累计领取
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: CONTRIBUTION }} />
            个人累计缴费
          </span>
          {data.baselinePayout && (
            <span className="inline-flex items-center gap-1.5">
              <i className="w-4 border-t-2 border-dashed" style={{ borderColor: MUTED }} />
              基准方案
            </span>
          )}
        </div>
      </div>

      <svg
        role="img"
        aria-label={`养老金累计领取与缴费图，${Math.round(result.currentAge)} 岁开始，${formatAge(data.retirement)}退休，预期 ${Math.round(result.lifeExpectancy)} 岁`}
        viewBox={`0 0 ${width} ${height}`}
        className="mt-3 block w-full"
        style={{ touchAction: 'pan-y' }}
        onPointerMove={handleMove}
        onPointerLeave={() => setHoverAge(null)}
      >
        <rect x={ageToX(data.startAge)} y={panel1Top} width={ageToX(data.retirement) - ageToX(data.startAge)} height={panel1Bottom - panel1Top} fill="#f4f5f2" opacity="0.7" />
        <rect x={ageToX(data.retirement)} y={panel1Top} width={ageToX(data.endAge) - ageToX(data.retirement)} height={panel1Bottom - panel1Top} fill="#fbf3f1" opacity="0.55" />
        <rect x={ageToX(result.breakEven.accountExhaustAge)} y={panel1Top} width={ageToX(data.endAge) - ageToX(result.breakEven.accountExhaustAge)} height={panel1Bottom - panel1Top} fill="#b23a2e" opacity="0.035" />

        {y1Ticks.map((tick) => (
          <g key={`y1-${tick}`}>
            <line x1={margin.left} x2={margin.left + plotWidth} y1={y1(tick)} y2={y1(tick)} stroke={GRID} strokeWidth="1" />
            <text x={margin.left - 8} y={y1(tick) + 4} textAnchor="end" fontSize={compact ? 10 : 11} fill={MUTED}>
              {Math.round(tick / 10000)}
            </text>
          </g>
        ))}
        {y2Ticks.map((tick) => (
          <g key={`y2-${tick}`}>
            <line x1={margin.left} x2={margin.left + plotWidth} y1={y2(tick)} y2={y2(tick)} stroke={GRID} strokeWidth="1" />
            <text x={margin.left - 8} y={y2(tick) + 4} textAnchor="end" fontSize={compact ? 10 : 11} fill={MUTED}>
              {tick >= 10000 ? `${(tick / 10000).toFixed(1)}万` : Math.round(tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line x1={ageToX(tick)} x2={ageToX(tick)} y1={panel1Top} y2={panel2Bottom} stroke={GRID} strokeWidth="1" opacity="0.7" />
            <text x={ageToX(tick)} y={panel2Bottom + 18} textAnchor="middle" fontSize={compact ? 10 : 11} fill={MUTED}>
              {tick}
            </text>
          </g>
        ))}

        <text x={margin.left + 4} y={panel1Top - 8} fontSize={compact ? 10 : 11} fill={MUTED}>万元</text>
        <text x={margin.left + 4} y={panel2Top - 8} fontSize={compact ? 10 : 11} fill={MUTED}>元/月</text>
        <text x={margin.left + 4} y={panel2Top + 14} fontSize={compact ? 10 : 11} fill={MUTED}>
          月养老金 · 按年调整 {(result.meta.assumptions.pensionAdjust * 100).toFixed(1)}%
        </text>
        <text x={margin.left + plotWidth} y={panel2Bottom + 36} textAnchor="end" fontSize={compact ? 10 : 11} fill={MUTED}>年龄（岁）</text>

        <text x={ageToX(data.endAge) - 4} y={panel1Bottom - 8} textAnchor="end" fontSize={compact ? 10 : 10} fill={MUTED}>
          账户领完后由统筹继续支付
        </text>

        <path d={areaPath(data.payout, y1, panel1Bottom)} fill={PAYOUT} opacity="0.1" />
        <path d={linePath(data.contribution, y1)} fill="none" stroke={CONTRIBUTION} strokeWidth="2" />
        {data.baselinePayout && (
          <path d={linePath(data.baselinePayout, y1)} fill="none" stroke={MUTED} strokeWidth="2" strokeDasharray="5 4" />
        )}
        <path d={linePath(data.payout, y1)} fill="none" stroke={PAYOUT} strokeWidth="2.5" />

        <path d={areaPath(data.monthly, y2, panel2Bottom)} fill={PAYOUT} opacity="0.08" />
        <path d={linePath(data.monthly, y2)} fill="none" stroke={PAYOUT} strokeWidth="2" />
        <line x1={ageToX(data.retirement)} x2={ageToX(data.endAge)} y1={y2(result.monthly.total)} y2={y2(result.monthly.total)} stroke={MUTED} strokeDasharray="4 4" strokeWidth="1" />

        {markerSpecs.map((marker, index) => {
          const markerX = ageToX(marker.age);
          const labelY = panel1Top + 16 + index * 15;
          const labelWidth = Math.min(plotWidth * 0.8, marker.label.length * 10 + 16);
          const labelX = markerX > width - margin.right - labelWidth - 8
            ? Math.max(margin.left, markerX - labelWidth - 4)
            : Math.min(markerX + 4, width - margin.right - labelWidth);
          return (
            <g key={marker.label}>
              <line x1={markerX} x2={markerX} y1={panel1Top} y2={panel2Bottom} stroke={marker.stroke} strokeDasharray={marker.dash} strokeWidth="1" opacity={marker.opacity} />
              <circle cx={labelX + 5} cy={labelY - 3} r="3" fill={marker.stroke} />
              <rect x={labelX} y={labelY - 12} width={labelWidth} height="16" rx="3" fill="#ffffff" opacity="0.92" />
              <text x={labelX + 12} y={labelY} fontSize={compact ? 10 : 10} fill={INK}>{marker.label}</text>
            </g>
          );
        })}

        {result.breakEven.totalAge !== null && result.breakEven.totalAge <= data.endAge && (
          <g>
            <circle cx={ageToX(result.breakEven.totalAge)} cy={y1(result.contributions.personalCash)} r="5" fill={PAYOUT} stroke="#ffffff" strokeWidth="2" />
            <text x={ageToX(result.breakEven.totalAge) + 8} y={y1(result.contributions.personalCash) - 8} fontSize={compact ? 10 : 10} fill={INK}>
              回收点
            </text>
          </g>
        )}

        {result.lifeExpectancy >= data.startAge && result.lifeExpectancy <= data.endAge && (
          <>
            <circle cx={ageToX(result.lifeExpectancy)} cy={y1(result.cumulative.toLife)} r="5" fill={PAYOUT} stroke="#ffffff" strokeWidth="2" />
            <text x={ageToX(result.lifeExpectancy) - 8} y={y1(result.cumulative.toLife) - 10} textAnchor="end" fontSize={compact ? 10 : 11} fontWeight="600" fill={INK}>
              {formatWan(result.cumulative.toLife)}
            </text>

            <circle cx={ageToX(result.lifeExpectancy)} cy={y2(result.cumulative.monthlyAtLife)} r="4" fill={PAYOUT} stroke="#ffffff" strokeWidth="2" />
            <text x={ageToX(result.lifeExpectancy) + 8} y={y2(result.cumulative.monthlyAtLife) + 4} fontSize={compact ? 10 : 10} fill={INK}>
              {formatCurrency(result.cumulative.monthlyAtLife)} 元
            </text>
          </>
        )}

        <text x={margin.left + 6} y={panel1Bottom - 8} fontSize={compact ? 10 : 10} fill={MUTED}>
          个人累计缴费 {formatWan(result.contributions.personalCash)}
        </text>

        {hoverAge !== null && (
          <g pointerEvents="none">
            <line x1={ageToX(hoverAge)} x2={ageToX(hoverAge)} y1={panel1Top} y2={panel2Bottom} stroke={INK} strokeWidth="1" opacity="0.25" />
            <circle cx={ageToX(hoverAge)} cy={y1(hoverPayout)} r="4" fill={PAYOUT} stroke="#ffffff" strokeWidth="2" />
            <rect x={tooltipX} y={panel1Top + 4} width="166" height="82" rx="6" fill="#ffffff" stroke="#dfe3dc" />
            <text x={tooltipX + 10} y={panel1Top + 22} fontSize="11" fontWeight="600" fill={INK}>{Math.round(hoverAge)} 岁</text>
            <text x={tooltipX + 10} y={panel1Top + 40} fontSize="10" fill={MUTED}>累计领取</text>
            <text x={tooltipX + 156} y={panel1Top + 40} fontSize="10" textAnchor="end" fill={INK}>{formatWan(hoverPayout)}</text>
            <text x={tooltipX + 10} y={panel1Top + 56} fontSize="10" fill={MUTED}>个人累计缴费</text>
            <text x={tooltipX + 156} y={panel1Top + 56} fontSize="10" textAnchor="end" fill={INK}>{formatWan(hoverContribution)}</text>
            <text x={tooltipX + 10} y={panel1Top + 72} fontSize="10" fill={MUTED}>月养老金</text>
            <text x={tooltipX + 156} y={panel1Top + 72} fontSize="10" textAnchor="end" fill={INK}>
              {hoverMonthly > 0 ? `${formatCurrency(hoverMonthly)} 元` : '—'}
            </text>
          </g>
        )}
      </svg>

      <p className="mt-1 text-xs text-stone-500">
        {compact ? '轻触图表查看任意年龄的累计领取、个人累计缴费与月养老金。' : '悬停查看任意年龄的累计领取、个人累计缴费与月养老金。'}
      </p>
      <p className="mt-1 text-xs text-stone-500">
        下半部分的月养老金按“高级假设”里的养老金年调整逐年增长（当前{' '}
        {(result.meta.assumptions.pensionAdjust * 100).toFixed(1)}%），不是记账利率或计发基数增长率。
      </p>
      <p className="mt-1 text-xs text-stone-500">
        名义金额，未折现；个人账户余额可继承，统筹部分不可继承。
      </p>

      <details className="mt-3 rounded-xl border border-stone-300 bg-white p-3">
        <summary className="cursor-pointer text-xs text-stone-500">查看数据表</summary>
        <table className="mt-2 w-full text-left text-xs tabular-nums">
          <thead className="text-stone-500">
            <tr>
              <th className="py-1 font-normal">年龄</th>
              <th className="py-1 font-normal">累计领取</th>
              <th className="py-1 font-normal">个人累计缴费</th>
              <th className="py-1 font-normal">月养老金</th>
            </tr>
          </thead>
          <tbody>
            {tableAges.map((age) => {
              const monthly = age < data.retirement
                ? 0
                : result.monthly.total * Math.pow(1 + result.meta.assumptions.pensionAdjust, Math.max(0, Math.floor(age - data.retirement)));
              return (
                <tr key={age} className="border-t border-stone-100">
                  <td className="py-1">{formatAge(age)}</td>
                  <td className="py-1">{formatWan(interpolate(data.payout, age))}</td>
                  <td className="py-1">{formatWan(interpolate(data.contribution, age))}</td>
                  <td className="py-1">{monthly > 0 ? `${formatCurrency(monthly)} 元` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </div>
  );
}
