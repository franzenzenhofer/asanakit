import { savedAsKey, STORED, type KV, type StagedKV, type StoredKey } from './kv.js';

/**
 * Stored text this version of the app cannot read. It may be the only copy of a
 * teacher's work, so it is kept raw under a key of its own and never deleted: a
 * later version, or a person, may still read it. It gets there when something else is about to be written in its place.
 */
export interface Unreadable {
  readonly key: StoredKey;
  readonly text: string;
  /** For a draft: the saved entry it belonged to. */
  readonly savedAs?: string;
}

/** `<key>.quarantine`, then `<key>.quarantine-2`, `<key>.quarantine-3`, ... */
const slotKey = (key: StoredKey, slot: number): string => `${key}.quarantine${slot === 1 ? '' : `-${slot}`}`;

/** Everything set aside for one key, oldest first. */
export const quarantined = (kv: KV, key: StoredKey): Unreadable[] => {
  const found: Unreadable[] = [];
  for (;;) {
    const slot = slotKey(key, found.length + 1);
    const text = kv.get(slot);
    if (text === null) return found;
    const savedAs = kv.get(savedAsKey(slot));
    found.push({ key, text, ...(savedAs === null ? {} : { savedAs }) });
  }
};

export const allQuarantined = (kv: KV): Unreadable[] => Object.values(STORED).flatMap((key) => quarantined(kv, key));

/**
 * Keeps the text in the next free slot. Answers false when exactly this was set aside before.
 * Staged, because the text and its link, and usually the place it came from, change together.
 */
export const setAside = (kv: StagedKV, { key, text, savedAs }: Unreadable): boolean => {
  const known = quarantined(kv, key);
  if (known.some((item) => item.text === text && item.savedAs === savedAs)) return false;
  const slot = slotKey(key, known.length + 1);
  if (savedAs !== undefined) kv.set(savedAsKey(slot), savedAs);
  kv.set(slot, text);
  return true;
};
