import { signal, type Signal } from '@preact/signals';
import type { SheetSpecInput } from '@asanakit/model/index.js';
import type { KV } from './kv.js';

export interface SavedPose {
  readonly id: string;
  readonly name: string;
  readonly yaml: string;
  readonly savedAt: string;
}

export interface SavedSheet {
  readonly id: string;
  readonly name: string;
  readonly spec: SheetSpecInput;
  readonly savedAt: string;
}

const POSES_KEY = 'asanakit.my-poses';
const SHEETS_KEY = 'asanakit.my-sheets';

const readList = <T>(kv: KV, key: string): T[] => {
  const raw = kv.get(key);
  if (raw === null) return [];
  return JSON.parse(raw) as T[];
};

/** The base id when it is free, otherwise the first free `base-2`, `base-3`, ... */
export const uniqueId = (base: string, taken: ReadonlySet<string>): string => {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
};

/** "My poses" and "my sheets": device-local collections behind the KV seam. */
export interface Collection {
  readonly myPoses: Signal<readonly SavedPose[]>;
  readonly mySheets: Signal<readonly SavedSheet[]>;
  /** Read storage again: another tab may have changed the entries since. */
  refresh(): void;
  /** Adds the entry, or replaces the one with the same id. */
  savePose(entry: Omit<SavedPose, 'savedAt'>): void;
  removePose(id: string): void;
  saveSheet(entry: Omit<SavedSheet, 'savedAt'>): void;
  removeSheet(id: string): void;
}

export const createCollection = (kv: KV): Collection => {
  const myPoses = signal<readonly SavedPose[]>(readList<SavedPose>(kv, POSES_KEY));
  const mySheets = signal<readonly SavedSheet[]>(readList<SavedSheet>(kv, SHEETS_KEY));

  const persistPoses = (list: readonly SavedPose[]): void => {
    myPoses.value = list;
    kv.set(POSES_KEY, JSON.stringify(list));
  };

  const persistSheets = (list: readonly SavedSheet[]): void => {
    mySheets.value = list;
    kv.set(SHEETS_KEY, JSON.stringify(list));
  };

  // Every change starts from what is stored now, or it would undo another tab's saves.
  const refresh = (): void => {
    myPoses.value = readList<SavedPose>(kv, POSES_KEY);
    mySheets.value = readList<SavedSheet>(kv, SHEETS_KEY);
  };

  return {
    myPoses,
    mySheets,
    refresh,
    savePose(entry: Omit<SavedPose, 'savedAt'>): void {
      refresh();
      const saved = { ...entry, savedAt: new Date().toISOString() };
      persistPoses([saved, ...myPoses.value.filter((p) => p.id !== entry.id)]);
    },
    removePose(id: string): void {
      refresh();
      persistPoses(myPoses.value.filter((p) => p.id !== id));
    },
    saveSheet(entry: Omit<SavedSheet, 'savedAt'>): void {
      refresh();
      const saved = { ...entry, savedAt: new Date().toISOString() };
      persistSheets([saved, ...mySheets.value.filter((s) => s.id !== entry.id)]);
    },
    removeSheet(id: string): void {
      refresh();
      persistSheets(mySheets.value.filter((s) => s.id !== id));
    },
  };
};
