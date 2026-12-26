import { computed, signal } from '@preact/signals';
import type { KV } from './kv.js';
import { whatHappened, type Unopened } from './unopened.js';

/** What the teacher must hear about storage. The app shell shows it on every page. */

const reasons = signal<ReadonlySet<Unopened>>(new Set());
const toldTexts = new Set<string>();

/** For stored text that is no document of this app. Each is told once, however often the app comes across it. */
export const tellUnopened = (text: string, why: Unopened): void => {
  if (toldTexts.has(text)) return;
  toldTexts.add(text);
  reasons.value = new Set([...reasons.value, why]);
};

export const closeUnopened = (): void => {
  reasons.value = new Set();
};

/** One message about all of it, with a sentence for each reason. */
export const unopenedMessage = computed<string | undefined>(() => (reasons.value.size === 0 ? undefined : [
  ...[...reasons.value].map((why) => whatHappened('Some of your saved work', why)),
  'Nothing was deleted: it is kept on this device, and a backup contains it (Sheets, then the menu at the top right).',
].join(' ')));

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
