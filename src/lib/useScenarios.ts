import { useEffect, useState } from 'react';
import type { CalcInput } from '../core/types';
import {
  loadScenarios,
  MAX_SCENARIOS,
  persistScenarios,
  toSavedScenario,
  type SavedScenario,
} from './scenarios';

export function useScenarios() {
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setScenarios(loadScenarios());
  }, []);

  function persist(next: SavedScenario[]) {
    try {
      persistScenarios(next);
      setScenarios(next);
      setError(null);
    } catch {
      setError('当前浏览器不能本地保存，可改用“复制方案链接”。');
    }
  }

  function save(input: CalcInput, name: string) {
    if (scenarios.length >= MAX_SCENARIOS) return;
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${scenarios.length}`;
    const fallbackName = `方案 ${scenarios.length + 1}`;
    persist([...scenarios, toSavedScenario(input, name.trim() || fallbackName, id)]);
  }

  function remove(id: string) {
    persist(scenarios.filter((scenario) => scenario.id !== id));
  }

  function rename(id: string, name: string) {
    persist(scenarios.map((scenario) => (
      scenario.id === id ? { ...scenario, name: name.slice(0, 16) } : scenario
    )));
  }

  return { scenarios, error, save, remove, rename };
}
