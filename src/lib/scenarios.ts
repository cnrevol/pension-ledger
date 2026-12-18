import type { CalcInput } from '../core/types';
import { DEFAULT_INPUT } from './defaults';
import { decodeState, encodeState } from './urlState';

export interface SavedScenario {
  id: string;
  name: string;
  input: Omit<CalcInput, 'today'>;
  savedAt: string;
}

const KEY = 'pension-ledger:scenarios';
export const MAX_SCENARIOS = 3;

export function scenarioToInput(scenario: SavedScenario): CalcInput {
  return { ...DEFAULT_INPUT, ...scenario.input, today: DEFAULT_INPUT.today };
}

export function loadScenarios(): SavedScenario[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): SavedScenario[] => {
      if (!item || typeof item !== 'object') return [];
      const candidate = item as {
        id?: unknown;
        name?: unknown;
        input?: unknown;
        savedAt?: unknown;
      };
      if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') return [];
      if (!candidate.input || typeof candidate.input !== 'object') return [];
      const validated = decodeState(encodeState({
        ...DEFAULT_INPUT,
        ...(candidate.input as Partial<CalcInput>),
        today: DEFAULT_INPUT.today,
      }));
      if (!validated) return [];
      const { today: _today, ...input } = { ...DEFAULT_INPUT, ...validated, today: DEFAULT_INPUT.today };
      return [{
        id: candidate.id,
        name: candidate.name.slice(0, 16),
        input,
        savedAt: typeof candidate.savedAt === 'string' ? candidate.savedAt : '',
      }];
    }).slice(0, MAX_SCENARIOS);
  } catch {
    return [];
  }
}

export function persistScenarios(scenarios: SavedScenario[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(scenarios.slice(0, MAX_SCENARIOS)));
}

export function toSavedScenario(input: CalcInput, name: string, id: string): SavedScenario {
  const { today: _today, ...rest } = input;
  return {
    id,
    name: name.slice(0, 16),
    input: rest,
    savedAt: new Date().toISOString(),
  };
}
