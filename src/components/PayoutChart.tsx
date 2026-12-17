import type { CalcResult } from '../core/types';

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

export function buildChartPoints(
  series: Array<{ age: number; cumulative: number }>,
  box: ChartBox,
): ChartPoint[] {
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
  const firstAge = result.series[0]?.age ?? 55;
  return {
    width: 600,
    height: 240,
    minAge: Math.min(55, Math.floor(firstAge)),
    maxAge: 100,
    maxY: maxValue,
  };
}

export function PayoutChart({ result }: { result: CalcResult }) {
  const box = buildChartBox(result);
  const points = buildChartPoints(result.series, box);
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(' ');
  const contributionsY = box.height - (result.contributions.personalCash / box.maxY) * box.height;
  const markers = buildMarkers(result, box);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-sm text-stone-500">累计领取曲线</h3>
        <span className="text-xs text-stone-400">到 100 岁</span>
      </div>
      <svg viewBox="0 0 600 240" role="img" aria-label="累计领取曲线" className="w-full">
        {[0, 60, 120, 180, 240].map((y) => (
          <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="#e7e5e4" strokeWidth="1" />
        ))}
        <line
          x1="0"
          x2="600"
          y1={contributionsY}
          y2={contributionsY}
          stroke="#a8a29e"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <path d={path} fill="none" stroke="var(--color-vermilion)" strokeWidth="2" />
        {markers.map((marker) => (
          <g key={marker.label}>
            <line
              x1={marker.x}
              x2={marker.x}
              y1="0"
              y2="240"
              stroke="#c8452f"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <text
              x={Math.min(600 - 4, marker.x + 4)}
              y="12"
              fontSize="9"
              fill="#c8452f"
              textAnchor={marker.x > 520 ? 'end' : 'start'}
            >
              {marker.label}
            </text>
          </g>
        ))}
        <text x="4" y="236" fontSize="9" fill="#78716c">55 岁</text>
        <text x="596" y="236" fontSize="9" fill="#78716c" textAnchor="end">100 岁</text>
      </svg>
      <p className="mt-1 text-xs text-stone-400">
        虚线为个人累计缴费；红线为累计领取。交点即缴费回收年龄。
      </p>
    </div>
  );
}
