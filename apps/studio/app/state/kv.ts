/** The tiny persistence seam: real localStorage in the app, real Map in tests. */
export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** Where the teacher's documents live. Released phones hold data under these names: never rename them. */
export const STORED = {
  poses: 'asanakit.my-poses',
  sheets: 'asanakit.my-sheets',
  poseDraft: 'asanakit.draft',
  sheetDraft: 'asanakit.sheet-draft',
} as const;

export type StoredKey = (typeof STORED)[keyof typeof STORED];

/** Beside a draft: the id of the saved entry it belongs to. */
export const savedAsKey = (key: string): string => `${key}.saved-as`;

export const memoryKV = (): KV => {
  const store = new Map<string, string>();
  return {
    get: (key) => store.get(key) ?? null,
    set: (key, value) => void store.set(key, value),
    remove: (key) => void store.delete(key),
  };
};

export const browserKV = (): KV => ({
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
});

export interface StagedKV extends KV {
  /** Write everything, in the order it was staged, or nothing at all. */
  commit(): void;
}

const put = (kv: KV, key: string, value: string | null): void => {
  if (value === null) kv.remove(key);
  else kv.set(key, value);
};

/** Collects writes that belong together, so that full storage cannot leave half of them behind. */
export const stagedKV = (kv: KV): StagedKV => {
  const staged = new Map<string, string | null>();
  return {
    get: (key) => staged.get(key) ?? (staged.has(key) ? null : kv.get(key)),
    set: (key, value) => void staged.set(key, value),
    remove: (key) => void staged.set(key, null),
    commit: (): void => {
      const written: { key: string; before: string | null }[] = [];
      try {
        for (const [key, value] of staged) {
          const before = kv.get(key);
          put(kv, key, value);
          written.push({ key, before });
        }
      } catch (error) {
        // Backwards, storage only passes through states that have fitted before.
        for (const { key, before } of written.reverse()) put(kv, key, before);
        throw error;
      }
    },
  };
};
