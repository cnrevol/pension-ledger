import type { CalcInput } from '../core/types';
import { decodeState, encodeState } from './urlState';

export function decodeStoredInput(raw: string | null): Partial<CalcInput> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CalcInput;
    return decodeState(encodeState(parsed));
  } catch {
    return null;
  }
}
