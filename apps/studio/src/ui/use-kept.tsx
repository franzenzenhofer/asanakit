import { useRef, useState } from 'preact/hooks';
import { entryName } from './return-place.js';

/** By entry of the history and name, as the places of `return-place.tsx`. They last as long as the page is loaded. */
const kept = new Map<string, unknown>();

interface Kept<Value> {
  readonly value: Value;
  readonly keep: (next: Value) => void;
  /** Call it when the work is done or given up, or Forward would bring it back. */
  readonly forget: () => void;
}

/** What somebody has begun in a screen and not stored, such as ticks. It is there again when they come back from Settings. */
export const useKept = <Value,>(name: string, start: Value): Kept<Value> => {
  const key = useRef<string>();
  key.current ??= `${entryName()} ${name}`;
  const place = key.current;
  const [value, setValue] = useState<Value>(() => (kept.has(place) ? kept.get(place) as Value : start));
  return {
    value,
    keep: (next: Value): void => {
      kept.set(place, next);
      setValue(next);
    },
    forget: (): void => {
      kept.delete(place);
    },
  };
};
