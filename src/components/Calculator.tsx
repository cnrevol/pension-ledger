import { useEffect, useMemo, useState } from 'react';
import { calculate } from '../core/calc';
import type { CalcInput, RegionPolicy } from '../core/types';
import { getRegion, REGIONS } from '../data/regions';
import { track } from '../lib/analytics';
import { DEFAULT_INPUT } from '../lib/defaults';
import { decodeStoredInput } from '../lib/persist';
import { decodeState, encodeState } from '../lib/urlState';
import { CTA } from './CTA';
import { InputPanel } from './InputPanel';
import { PayoutChart } from './PayoutChart';
import { ResultPanel } from './ResultPanel';
import { ShareCard } from './ShareCard';

const STORAGE_KEY = 'pension-ledger:input';
const CUSTOM_FALLBACK = { pensionBase: 7000, base60: 4200 };

export function Calculator() {
  const [input, setInput] = useState<CalcInput>(DEFAULT_INPUT);
  const [hydrated, setHydrated] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [urlWarning, setUrlWarning] = useState(false);

  useEffect(() => {
    const search = window.location.search;
    if (search) {
      const fromUrl = decodeState(search);
      if (fromUrl) {
        setInput({ ...DEFAULT_INPUT, ...fromUrl, today: DEFAULT_INPUT.today });
      } else {
        setUrlWarning(true);
      }
    } else {
      const stored = decodeStoredInput(window.localStorage.getItem(STORAGE_KEY));
      if (stored) {
        setInput({ ...DEFAULT_INPUT, ...stored, today: DEFAULT_INPUT.today });
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    track('calc_complete');
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, '', encodeState(input));
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
      } catch {
        // ignore storage failures
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [input, hydrated]);

  const region = useMemo<RegionPolicy>(() => (
    input.regionId === 'custom'
      ? getRegion('custom', input.customBases ?? CUSTOM_FALLBACK)
      : REGIONS[input.regionId]
  ), [input.regionId, input.customBases]);

  const regionMap = useMemo(() => ({ ...REGIONS, custom: region }), [region]);
  const result = useMemo(() => calculate(input, regionMap), [input, regionMap]);

  function handleChange(patch: Partial<CalcInput>) {
    setInput((prev) => {
      const next = { ...prev, ...patch };
      if ('regionId' in patch) delete next.monthlyPayment;
      if ('ratio' in patch && !('futureRatio' in patch) && typeof patch.ratio === 'number') {
        next.futureRatio = patch.ratio;
      }
      if ('retirementAgeOverride' in patch && patch.retirementAgeOverride === undefined) {
        delete next.retirementAgeOverride;
      }
      return next;
    });
    track('param_change');
    if ('regionId' in patch) track('region_switch', { region: String(patch.regionId) });
  }

  const siteUrl = typeof window === 'undefined'
    ? 'https://example.com'
    : `${window.location.origin}${window.location.pathname}${encodeState(input)}`;
  const impossible = result.qualification.impossible === true;

  return (
    <div>
      {urlWarning && (
        <p role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          链接参数无法识别，已使用默认值。
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <InputPanel value={input} onChange={handleChange} regions={REGIONS} />
        <div className="space-y-5">
          <ResultPanel
            result={result}
            onShare={() => {
              setShareOpen(true);
              track('share_open');
            }}
          />
          {!impossible && <PayoutChart result={result} />}
          {!impossible && shareOpen && <ShareCard result={result} siteUrl={siteUrl} />}
          <CTA />
        </div>
      </div>
    </div>
  );
}
