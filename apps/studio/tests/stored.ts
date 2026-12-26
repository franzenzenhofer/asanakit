import type { PoseSpec, SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { library } from '../app/state/library.js';
import type { SavedPose, SavedSheet } from '../app/state/collection.js';
import { memoryKV, type KV } from '../app/state/kv.js';

const SAVED_AT = '2026-12-01T00:00:00.000Z';

/** Entries as the app stores them. A different knee angle makes a different pose. */
export const storedPose = (id: string, name: string, knee = 10): SavedPose => ({
  id, name, savedAt: SAVED_AT,
  yaml: `asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\nfigure:\n  joints:\n    shinL: ${knee}\n`,
});

export const libraryPose = (id: string): PoseSpec => {
  const pose = library().poses.get(id);
  if (pose === undefined) throw new Error(`no library pose ${id}`);
  return pose;
};

/** A step is the id of a library pose, or a pose of its own. The sheet carries them all, as every sheet does. */
export const storedSheet = (id: string, name: string, steps: readonly (string | PoseSpec)[] = ['tadasana']): SavedSheet => {
  const poses = steps.map((step) => (typeof step === 'string' ? libraryPose(step) : step));
  const spec: SheetSpecInput = {
    asanakit: 3, kind: 'sheet', id, name, sections: [{ name: 'Practice', steps: poses.map((pose) => ({ pose: pose.id })) }], poses,
  };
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

/** Storage that lists every key that was written or taken away since it was filled. */
export const recordingKV = (stored: Readonly<Record<string, string>> = {}): { readonly kv: KV; readonly writes: readonly string[] } => {
  const store = memoryKV();
  for (const [key, value] of Object.entries(stored)) store.set(key, value);
  const writes: string[] = [];
  return {
    writes,
    kv: {
      get: (key) => store.get(key),
      set: (key, value) => { writes.push(key); store.set(key, value); },
      remove: (key) => { writes.push(key); store.remove(key); },
    },
  };
};
