// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_INPUT } from '../defaults';
import { loadScenarios, MAX_SCENARIOS, persistScenarios, scenarioToInput, toSavedScenario } from '../scenarios';

beforeEach(() => {
  window.localStorage.clear();
});

describe('scenarios', () => {
  it('strips today and caps the name', () => {
    const scenario = toSavedScenario(DEFAULT_INPUT, 'x'.repeat(30), 'id1');
    expect(scenario.input).not.toHaveProperty('today');
    expect(scenario.name).toHaveLength(16);
    expect(scenarioToInput(scenario).today).toBe(DEFAULT_INPUT.today);
  });

  it('persists and limits the list to three', () => {
    const list = Array.from({ length: 5 }, (_, index) => (
      toSavedScenario(DEFAULT_INPUT, `方案 ${index}`, `id${index}`)
    ));
    persistScenarios(list);
    const loaded = loadScenarios();
    expect(loaded).toHaveLength(MAX_SCENARIOS);
    expect(loaded[0]?.name).toBe('方案 0');
  });

  it('drops corrupt or invalid entries', () => {
    window.localStorage.setItem('pension-ledger:scenarios', 'not json');
    expect(loadScenarios()).toEqual([]);

    window.localStorage.setItem(
      'pension-ledger:scenarios',
      JSON.stringify([{ id: 'x', name: 'bad', input: { regionId: 'gd' } }]),
    );
    expect(loadScenarios()).toEqual([]);
  });
});
