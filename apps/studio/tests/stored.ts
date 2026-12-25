import type { SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { SavedPose, SavedSheet } from '../app/state/collection.js';
import { memoryKV, type KV } from '../app/state/kv.js';

const SAVED_AT = '2026-12-01T00:00:00.000Z';

/** Entries as the app stores them. A different knee angle makes a different pose. */
export const storedPose = (id: string, name: string, knee = 10): SavedPose => ({
  id, name, savedAt: SAVED_AT,
  yaml: `asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\nfigure:\n  joints:\n    shinL: ${knee}\n`,
});

export const storedSheet = (id: string, name: string, steps: readonly string[] = ['tadasana']): SavedSheet => {
  const spec: SheetSpecInput = { asanakit: 3, kind: 'sheet', id, name, sections: [{ name: 'Practice', steps: steps.map((pose) => ({ pose })) }] };
  return { id, name, spec, savedAt: SAVED_AT };
};

/** Storage with a limit on keys and values together, like the one browsers set. */
export const limitedKV = (limit: number): KV => {
  const kv = memoryKV();
  const sizes = new Map<string, number>();
  return {
    get: (key) => kv.get(key),
    set: (key, value) => {
      const others = [...sizes].reduce((sum, [k, size]) => (k === key ? sum : sum + size), 0);
      if (others + key.length + value.length > limit) throw new DOMException('quota', 'QuotaExceededError');
      sizes.set(key, key.length + value.length);
      kv.set(key, value);
    },
    remove: (key) => {
      sizes.delete(key);
      kv.remove(key);
    },
  };
};
