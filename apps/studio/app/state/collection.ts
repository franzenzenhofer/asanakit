import { signal, type Signal } from '@preact/signals';
import { completeSheet, parsePose, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { z } from 'zod';
import { stagedKV, STORED, type KV, type StoredKey } from './kv.js';
import { setAside } from './quarantine.js';
import { unreadableFound } from './storage-notice.js';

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

const isReadable = (read: () => unknown): boolean => {
  try {
    read();
    return true;
  } catch {
    return false;
  }
};

const isPoseText = (text: string): boolean => isReadable(() => parsePose(text));

/** Storage can hold anything there, even nothing: whatever cannot be completed is not a sheet. */
const isSheet = (value: unknown): boolean => isReadable(() => completeSheet(value as SheetSpecInput));

const poseEntry = z.object({ id: z.string().min(1), name: z.string(), yaml: z.string().refine(isPoseText), savedAt: z.string() });
const sheetEntry = z.object({ id: z.string().min(1), name: z.string(), spec: z.custom<SheetSpecInput>(isSheet), savedAt: z.string() });

export const isSavedPose = (value: unknown): value is SavedPose => poseEntry.safeParse(value).success;
export const isSavedSheet = (value: unknown): value is SavedSheet => sheetEntry.safeParse(value).success;

export interface SortedEntries<T> {
  readonly entries: readonly T[];
  /** The raw text of everything that is not a readable entry. */
  readonly unreadable: readonly string[];
}

/** One bad entry must not hide the good ones beside it. */
export const sortEntries = <T>(list: readonly unknown[], isEntry: (value: unknown) => value is T): SortedEntries<T> => {
  const entries: T[] = [];
  const unreadable: string[] = [];
  for (const value of list) {
    if (isEntry(value)) entries.push(value);
    else unreadable.push(JSON.stringify(value));
  }
  return { entries, unreadable };
};

export const readList = <T>(kv: KV, key: StoredKey, isEntry: (value: unknown) => value is T): SortedEntries<T> => {
  const raw = kv.get(key);
  if (raw === null) return { entries: [], unreadable: [] };
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? sortEntries(list, isEntry) : { entries: [], unreadable: [raw] };
  } catch {
    return { entries: [], unreadable: [raw] };
  }
};

/** Moves unreadable entries out of the list, so that the next save cannot write over them. */
const moveAside = <T>(kv: KV, key: StoredKey, { entries, unreadable }: SortedEntries<T>): void => {
  if (unreadable.length === 0) return;
  unreadableFound.value = true;
  const staged = stagedKV(kv);
  // The shorter list goes first: moving then needs almost no extra room in full storage.
  staged.set(key, JSON.stringify(entries));
  for (const text of unreadable) setAside(staged, { key, text });
  staged.commit();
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
  const myPoses = signal<readonly SavedPose[]>([]);
  const mySheets = signal<readonly SavedSheet[]>([]);

  // Stored first, shown second: the lists never show an entry that is not really there.
  const persistPoses = (list: readonly SavedPose[]): void => {
    kv.set(STORED.poses, JSON.stringify(list));
    myPoses.value = list;
  };

  const persistSheets = (list: readonly SavedSheet[]): void => {
    kv.set(STORED.sheets, JSON.stringify(list));
    mySheets.value = list;
  };

  // Every change starts from what is stored now, or it would undo another tab's saves.
  const refresh = (): void => {
    const poses = readList(kv, STORED.poses, isSavedPose);
    const sheets = readList(kv, STORED.sheets, isSavedSheet);
    myPoses.value = poses.entries;
    mySheets.value = sheets.entries;
    moveAside(kv, STORED.poses, poses);
    moveAside(kv, STORED.sheets, sheets);
  };

  try {
    refresh();
  } catch (error) {
    // Full storage must not stop the app from opening. The unreadable text is still where it was, and every
    // change tries to move it again before it writes.
    console.warn('[asanakit] could not set unreadable entries aside', error);
  }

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
