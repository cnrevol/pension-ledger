import { useMemo, useState } from 'react';
import { calculate } from '../core/calc';
import { formatAge, formatCurrency, formatWan } from '../lib/format';
import { regionMapFor } from '../lib/regionMap';
import { scenarioToInput, type SavedScenario } from '../lib/scenarios';

interface Props {
  scenarios: SavedScenario[];
  onSave: (name: string) => void;
  onLoad: (scenario: SavedScenario) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  storageError: string | null;
  max: number;
}

export function ScenarioLibrary({
  scenarios,
  onSave,
  onLoad,
  onDelete,
  onRename,
  storageError,
  max,
}: Props) {
  const [name, setName] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const rows = useMemo(() => scenarios.map((scenario) => {
    const input = scenarioToInput(scenario);
    const map = regionMapFor(input);
    const result = calculate(input, map);
    return {
      scenario,
      regionName: map[input.regionId]?.name ?? '',
      result,
    };
  }), [scenarios]);

  const full = scenarios.length >= max;

  return (
    <details data-testid="scenario-library" className="rounded-md border border-stone-300 bg-white p-4">
      <summary className="cursor-pointer text-sm text-stone-500">
        方案库（{scenarios.length}/{max}）
      </summary>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label htmlFor="scenarioName" className="sr-only">方案名称</label>
        <input
          id="scenarioName"
          value={name}
          maxLength={16}
          placeholder={`方案 ${scenarios.length + 1}`}
          onChange={(event) => setName(event.target.value)}
          className="min-w-0 flex-1 rounded-sm border border-stone-300 px-2 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={full}
          onClick={() => {
            onSave(name);
            setName('');
          }}
          className="rounded-sm border border-stone-300 px-3 py-1.5 text-xs text-stone-700 transition-colors hover:border-stone-500 disabled:opacity-40"
        >
          保存当前方案
        </button>
      </div>
      <p className="mt-1 text-xs text-stone-500">
        {full ? '最多 3 个，先删除一个。' : '保存后可载入或并列比较，最多 3 个。'}
      </p>

      {storageError && (
        <p role="alert" className="mt-2 text-xs text-[#7a2e26]">{storageError}</p>
      )}

      {rows.length === 0 ? (
        <p className="mt-3 text-xs leading-5 text-stone-500">
          还没有保存方案。先调好参数，保存 2–3 个再比较。
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-100">
          {rows.map(({ scenario, regionName, result }) => (
            <li key={scenario.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <input
                    defaultValue={scenario.name}
                    maxLength={16}
                    aria-label={`重命名 ${scenario.name}`}
                    onBlur={(event) => onRename(scenario.id, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur();
                    }}
                    className="w-28 rounded-sm border border-stone-200 px-2 py-1 text-xs"
                  />
                  <span className="text-xs text-stone-500">{regionName}</span>
                  <span className="text-xs text-stone-500">继续缴 {scenario.input.futureYears} 年</span>
                  <span className="text-xs text-stone-500">预期 {scenario.input.lifeExpectancy} 岁</span>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onLoad(scenario)}
                    className="rounded-sm border border-stone-300 px-2.5 py-1 text-xs text-stone-700"
                  >
                    载入
                  </button>
                  {confirmId === scenario.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(scenario.id);
                        setConfirmId(null);
                      }}
                      className="rounded-sm border border-[#d9b8b2] bg-[#fbf3f1] px-2.5 py-1 text-xs text-[#7a2e26]"
                    >
                      确认删除
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(scenario.id)}
                      className="rounded-sm border border-stone-300 px-2.5 py-1 text-xs text-stone-500"
                    >
                      删除
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 text-xs tabular-nums text-stone-600">
                <span>月领 {formatCurrency(result.monthly.total)}</span>
                <span>累计 {formatWan(result.cumulative.toLife)}</span>
                <span>全部回收 {result.breakEven.totalAge === null ? '—' : formatAge(result.breakEven.totalAge)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rows.length >= 2 && (
        <div className="mt-4 w-full min-w-0 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs tabular-nums">
            <thead className="text-stone-500">
              <tr>
                <th className="py-1.5 font-normal">方案</th>
                <th className="py-1.5 font-normal">月养老金</th>
                <th className="py-1.5 font-normal">个人累计缴费</th>
                <th className="py-1.5 font-normal">累计领取</th>
                <th className="py-1.5 font-normal">领取 / 缴费</th>
                <th className="py-1.5 font-normal">全部回收</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ scenario, result }) => {
                const multiple = result.contributions.personalCash > 0
                  ? result.cumulative.toLife / result.contributions.personalCash
                  : 0;
                return (
                  <tr key={scenario.id} className="border-t border-stone-100">
                    <td className="py-1.5">{scenario.name}</td>
                    <td className="py-1.5">{formatCurrency(result.monthly.total)}</td>
                    <td className="py-1.5">{formatWan(result.contributions.personalCash)}</td>
                    <td className="py-1.5">{formatWan(result.cumulative.toLife)}</td>
                    <td className="py-1.5">×{multiple.toFixed(1)}</td>
                    <td className="py-1.5">
                      {result.breakEven.totalAge === null ? '—' : formatAge(result.breakEven.totalAge)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
