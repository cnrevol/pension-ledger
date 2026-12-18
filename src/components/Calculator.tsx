import { useEffect, useMemo, useRef, useState } from 'react';
import { calculate } from '../core/calc';
import type { CalcInput, RegionPolicy } from '../core/types';
import { getRegion, REGIONS } from '../data/regions';
import { track } from '../lib/analytics';
import { DEFAULT_INPUT } from '../lib/defaults';
import { decodeStoredInput } from '../lib/persist';
import { decodeState, encodeState } from '../lib/urlState';
import { MAX_SCENARIOS, scenarioToInput, type SavedScenario } from '../lib/scenarios';
import { useDialogFocus } from '../lib/useDialogFocus';
import { useScenarios } from '../lib/useScenarios';
import { BaselineDelta } from './BaselineDelta';
import { CTA } from './CTA';
import { InputPanel } from './InputPanel';
import { MobileQuickControls } from './MobileQuickControls';
import { PayoutChart } from './PayoutChart';
import { ResultPanel } from './ResultPanel';
import { ScenarioLibrary } from './ScenarioLibrary';
import { ShareCard } from './ShareCard';
import { TierCompare } from './TierCompare';

const STORAGE_KEY = 'pension-ledger:input';
const CUSTOM_FALLBACK = { pensionBase: 7000, base60: 4200 };

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const query = window.matchMedia?.('(min-width: 768px)');
    if (!query) return;
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isDesktop;
}

export function Calculator() {
  const isDesktop = useIsDesktop();
  const [input, setInput] = useState<CalcInput>(DEFAULT_INPUT);
  const [hydrated, setHydrated] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [urlWarning, setUrlWarning] = useState(false);
  const [baseline, setBaseline] = useState<CalcInput | null>(null);
  const [copied, setCopied] = useState(false);
  const [mobileParamsOpen, setMobileParamsOpen] = useState(false);
  const mobilePanelRef = useRef<HTMLDetailsElement>(null);
  const scenarioState = useScenarios();
  const shareRef = useDialogFocus(shareOpen, () => setShareOpen(false));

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
  const baselineResult = useMemo(
    () => (baseline ? calculate(baseline, regionMap) : null),
    [baseline, regionMap],
  );

  function handleChange(patch: Partial<CalcInput>) {
    if ('regionId' in patch) setBaseline(null);
    setInput((prev) => {
      const next = { ...prev, ...patch };
      if ('regionId' in patch || 'identity' in patch) delete next.monthlyPayment;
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

  function openFullParams() {
    setMobileParamsOpen(true);
    window.setTimeout(() => {
      mobilePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function loadScenario(scenario: SavedScenario) {
    setInput(scenarioToInput(scenario));
    setBaseline(null);
    setShareOpen(false);
    window.setTimeout(() => {
      document.querySelector('[data-testid="result-panel"]')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 80);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      {urlWarning && (
        <p role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          链接参数无法识别，已使用默认值。
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        <div className="input-shell lg:sticky lg:top-4">
          {isDesktop ? (
            <InputPanel value={input} onChange={handleChange} regions={REGIONS} />
          ) : (
            <details
              ref={mobilePanelRef}
              open={mobileParamsOpen}
              onToggle={(event) => setMobileParamsOpen(event.currentTarget.open)}
              className="rounded-md border border-stone-300 bg-white p-4"
            >
              <summary className="cursor-pointer text-sm font-medium text-stone-700">调整测算参数</summary>
              <div className="mt-4">
                <InputPanel value={input} onChange={handleChange} regions={REGIONS} bare />
              </div>
            </details>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          <ResultPanel
            result={result}
            onShare={() => {
              setShareOpen(true);
              track('share_open');
            }}
            onCopyLink={copyLink}
            copied={copied}
          >
            {!impossible && (
              <BaselineDelta
                current={result}
                baselineInput={baseline}
                baselineResult={baselineResult}
                onSet={() => setBaseline({ ...input })}
                onClear={() => setBaseline(null)}
              />
            )}
            {!impossible && <PayoutChart result={result} baseline={baselineResult} />}
            {!impossible && (
              <MobileQuickControls
                input={input}
                region={region}
                result={result}
                onChange={handleChange}
                onOpenFull={openFullParams}
              />
            )}
            {!impossible && (
              <TierCompare input={input} region={region} regionMap={regionMap} />
            )}
            {!impossible && (
              <ScenarioLibrary
                scenarios={scenarioState.scenarios}
                onSave={(name) => scenarioState.save(input, name)}
                onLoad={loadScenario}
                onDelete={scenarioState.remove}
                onRename={scenarioState.rename}
                storageError={scenarioState.error}
                max={MAX_SCENARIOS}
              />
            )}
          </ResultPanel>
        </div>
      </div>

      <div className="mt-4">
        <CTA />
      </div>

      {!impossible && shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="测算卡片"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
          onClick={() => setShareOpen(false)}
        >
          <div
            ref={shareRef}
            className="relative w-full max-w-4xl overscroll-contain rounded-lg bg-white p-4 shadow-2xl md:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setShareOpen(false)}
              className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-xl leading-none text-stone-500 shadow-sm transition-colors hover:text-stone-900"
            >
              ×
            </button>
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_250px] md:items-center md:gap-6">
              <div className="flex items-center justify-center rounded-md bg-white p-3">
                <ShareCard result={result} siteUrl={siteUrl} />
              </div>
              <div className="px-1 md:pr-2">
                <h3 className="font-serif text-xl text-stone-900">测算卡片</h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  保存图片，发给家人或朋友。卡片上的二维码指向当前参数下的测算页，扫码即可看到同一套方案。
                </p>
                <p className="mt-3 text-xs leading-5 text-stone-500">
                  数据版本 {result.region.dataVersion} · 测算结果仅供参考
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
