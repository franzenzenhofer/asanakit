import { signal, type Signal } from '@preact/signals';
import { parsePose, parseSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { z } from 'zod';
import { stagedKV, STORED, type KV, type StoredKey } from './kv.js';
import { setAside } from './quarantine.js';
import { tellUnopened } from './storage-notice.js';
import { whyUnopened, type Unopened } from './unopened.js';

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

const poseEntry = z.object({ id: z.string().min(1), name: z.string(), yaml: z.string(), savedAt: z.string() });
const sheetEntry = z.object({ id: z.string().min(1), name: z.string(), spec: z.record(z.string(), z.unknown()), savedAt: z.string() });

/** Throws at anything that is no entry with a document in it, and what it throws says why. */
type EntryCheck<T> = (value: unknown) => asserts value is T;

export const checkSavedPose: EntryCheck<SavedPose> = (value) => {
  const { id, yaml } = poseEntry.parse(value);
  parsePose(yaml, id);
};

/** A list keeps sheets as JSON, which is YAML too. So the one reader decides here as well. */
export const checkSavedSheet: EntryCheck<SavedSheet> = (value) => {
  const { id, spec } = sheetEntry.parse(value);
  parseSheet(JSON.stringify(spec), id);
};

/** The raw text of something that is not a readable entry. */
export interface UnreadableEntry {
  readonly text: string;
  readonly why: Unopened;
}

export interface SortedEntries<T> {
  readonly entries: readonly T[];
  readonly unreadable: readonly UnreadableEntry[];
}

/** One bad entry must not hide the good ones beside it. */
export const sortEntries = <T>(list: readonly unknown[], check: EntryCheck<T>): SortedEntries<T> => {
  const entries: T[] = [];
  const unreadable: UnreadableEntry[] = [];
  for (const value of list) {
    try {
      check(value);
      entries.push(value);
    } catch (error) {
      unreadable.push({ text: JSON.stringify(value), why: whyUnopened(error) });
    }
  }
  return { entries, unreadable };
};

export const readList = <T>(kv: KV, key: StoredKey, check: EntryCheck<T>): SortedEntries<T> => {
  const raw = kv.get(key);
  if (raw === null) return { entries: [], unreadable: [] };
  const noList: SortedEntries<T> = { entries: [], unreadable: [{ text: raw, why: 'broken' }] };
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? sortEntries(list, check) : noList;
  } catch {
    return noList;
  }
};

/** Moves unreadable entries out of the list, so that the next save cannot write over them. */
const moveAside = <T>(kv: KV, key: StoredKey, { entries, unreadable }: SortedEntries<T>): void => {
  if (unreadable.length === 0) return;
  const staged = stagedKV(kv);
  // The shorter list goes first: moving then needs almost no extra room in full storage.
  staged.set(key, JSON.stringify(entries));
  for (const { text } of unreadable) setAside(staged, { key, text });
  staged.commit();
};

/** "My poses" and "my sheets": device-local collections behind the KV seam. */
export interface Collection {
  readonly myPoses: Signal<readonly SavedPose[]>;
  readonly mySheets: Signal<readonly SavedSheet[]>;
  /**
   * Before a change: read storage again, because another tab may have changed the entries since, and move what cannot be
   * read out of the way.
   */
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

  const show = (): { readonly poses: SortedEntries<SavedPose>; readonly sheets: SortedEntries<SavedSheet> } => {
    const poses = readList(kv, STORED.poses, checkSavedPose);
    const sheets = readList(kv, STORED.sheets, checkSavedSheet);
    myPoses.value = poses.entries;
    mySheets.value = sheets.entries;
    for (const { text, why } of [...poses.unreadable, ...sheets.unreadable]) tellUnopened(text, why);
    return { poses, sheets };
  };

  // Every change starts from what is stored now, or it would undo another tab's saves.
  const refresh = (): void => {
    const { poses, sheets } = show();
    moveAside(kv, STORED.poses, poses);
    moveAside(kv, STORED.sheets, sheets);
  };

  // Looking at stored work changes nothing in storage: what cannot be read stays where it is until something is saved.
  show();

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
