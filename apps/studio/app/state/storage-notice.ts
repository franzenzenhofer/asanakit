import { computed, signal } from '@preact/signals';
import type { KV } from './kv.js';

/** What the teacher must hear about storage. The app shell shows it on every page. */

/** Something stored could not be read when the app looked at it. It was set aside, see quarantine.ts. */
export const unreadableFound = signal(false);

const failedKeys = signal<ReadonlySet<string>>(new Set());

/** The last attempt to write some document failed, so the newest change exists only on screen. */
export const writeFailed = computed(() => failedKeys.value.size > 0);

export const dismissWriteFailure = (): void => {
  failedKeys.value = new Set();
};

export const WRITE_FAILED =
  'Your last change could not be stored, probably because this device\'s storage is full. '
  + 'Download a backup (Sheets, then the menu at the top right), then delete poses or sheets you no longer need.';

const noteFailure = (key: string): void => {
  if (!failedKeys.value.has(key)) failedKeys.value = new Set([...failedKeys.value, key]);
};

const noteSuccess = (key: string): void => {
  if (failedKeys.value.has(key)) failedKeys.value = new Set([...failedKeys.value].filter((failed) => failed !== key));
};

/** Storage that notices every failed write, whoever made it, and explains it in plain words. */
export const watchedKV = (kv: KV): KV => ({
  get: (key) => kv.get(key),
  set: (key, value): void => {
    try {
      kv.set(key, value);
    } catch (cause) {
      noteFailure(key);
      throw new Error(WRITE_FAILED, { cause });
    }
    noteSuccess(key);
  },
  remove: (key) => kv.remove(key),
});
