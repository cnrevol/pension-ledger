import type { CalcInput, CalcResult, RegionPolicy } from '../core/types';
import { formatCurrency, formatWan } from '../lib/format';

interface Props {
  input: CalcInput;
  region: RegionPolicy;
  result: CalcResult;
  onChange: (patch: Partial<CalcInput>) => void;
  onOpenFull: () => void;
}

export function MobileQuickControls({ input, region, result, onChange, onOpenFull }: Props) {
  const personalRate = input.identity === 'flexible'
    ? region.rates.flexibleTotal
    : region.rates.employeePersonal;

  return (
    <section data-testid="mobile-quick" className="rounded-md border border-stone-300 bg-white p-3 lg:hidden">
      <div className="flex items-center justify-between">
        <h3 className="text-sm text-stone-600">快捷调整</h3>
        <button
          type="button"
          onClick={onOpenFull}
          className="text-xs text-stone-500 underline underline-offset-4"
        >
          更多参数
        </button>
      </div>

      <div role="group" aria-label="快捷缴费档次" className="mt-2 flex flex-nowrap gap-1">
        {region.tiers.map((tier) => (
          <button
            key={tier.ratio}
            type="button"
            aria-pressed={input.ratio === tier.ratio}
            onClick={() => onChange({ ratio: tier.ratio, monthlyPayment: tier.base * personalRate })}
            className={`rounded-full border px-1 py-1.5 text-xs ${
              input.ratio === tier.ratio
                ? 'border-[var(--color-vermilion)] bg-[var(--color-vermilion)] text-white'
                : 'border-stone-300'
            }`}
          >
            {Math.round(tier.ratio * 100)}%
          </button>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="quickFutureYears" className="mb-1 block text-xs text-stone-500">继续缴几年</label>
          <input
            id="quickFutureYears"
            type="number"
            min={0}
            max={44}
            step={0.5}
            value={input.futureYears}
            onChange={(event) => onChange({ futureYears: Number(event.target.value) })}
            className="w-full rounded-sm border border-stone-300 px-2 py-1.5 text-xs"
          />
        </div>
        <div>
          <label htmlFor="quickLife" className="mb-1 block text-xs text-stone-500">
            预期寿命 {input.lifeExpectancy} 岁
          </label>
          <input
            id="quickLife"
            type="range"
            min={60}
            max={100}
            value={input.lifeExpectancy}
            onChange={(event) => onChange({ lifeExpectancy: Number(event.target.value) })}
            className="w-full"
          />
        </div>
      </div>

      <p className="mt-2 text-xs tabular-nums text-stone-600">
        月领 {formatCurrency(result.monthly.total)} 元　累计 {formatWan(result.cumulative.toLife)}
      </p>
    </section>
  );
}
