import { effect, type Signal } from '@preact/signals';
import {
  parseAuthoredPose, parseAuthoredSheet, serializePose, serializeSheet, type PoseSpecInput, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { loadPose, pose, poseSavedAs } from './doc.js';
import { savedAsKey, stagedKV, STORED, type KV, type StoredKey } from './kv.js';
import { setAside } from './quarantine.js';
import { loadSheet, sheet, sheetSavedAs } from './sheet-doc.js';
import { tellUnopened } from './storage-notice.js';
import { whyUnopened } from './unopened.js';

const DEBOUNCE_MS = 400;

/** One working document and how it travels to and from storage. */
interface Draft<T> {
  readonly key: StoredKey;
  readonly document: Signal<T>;
  /** Which saved entry the document belongs to, stored beside it under its own key. */
  readonly savedAs: Signal<string | null>;
  readonly read: (text: string, source: string) => T;
  readonly load: (value: T, savedAs: string | null) => void;
  readonly serialize: (value: T) => string;
}

const poseDraft: Draft<PoseSpecInput> = {
  key: STORED.poseDraft,
  document: pose,
  savedAs: poseSavedAs,
  read: parseAuthoredPose,
  load: loadPose,
  serialize: serializePose,
};

const sheetDraft: Draft<SheetSpecInput> = {
  key: STORED.sheetDraft,
  document: sheet,
  savedAs: sheetSavedAs,
  read: parseAuthoredSheet,
  load: loadSheet,
  serialize: serializeSheet,
};

/**
 * The draft round-trips as authored input, not schema output with defaults baked in.
 * Answers with the stored text when it cannot be read.
 */
const restore = <T>(kv: KV, draft: Draft<T>): string | null => {
  const text = kv.get(draft.key);
  if (text === null) return null;
  let document: T;
  try {
    document = draft.read(text, 'draft');
  } catch (error) {
    console.warn(`[asanakit] unreadable ${draft.key}`, error);
    tellUnopened(text, whyUnopened(error));
    return text;
  }
  draft.load(document, kv.get(savedAsKey(draft.key)));
  return null;
};

/** Moves an unreadable draft and its link out of the way of the draft that is about to be written. */
const moveAside = (kv: KV, key: StoredKey, text: string): void => {
  // Another tab may have written a good draft there since.
  if (kv.get(key) !== text) return;
  const savedAs = kv.get(savedAsKey(key));
  const staged = stagedKV(kv);
  staged.remove(key);
  staged.remove(savedAsKey(key));
  setAside(staged, { key, text, ...(savedAs === null ? {} : { savedAs }) });
  staged.commit();
};

/**
 * Loads the draft and answers with the function that writes the next ones.
 * An unreadable draft stays where it is until there is an edit to write, and nothing is written over it before it was moved.
 */
const openDraft = <T>(kv: KV, draft: Draft<T>): (() => void) => {
  let unreadable = restore(kv, draft);
  // Only real edits are written: a second tab that was merely open must not overwrite a newer draft.
  let stored = { value: draft.document.peek(), savedAs: draft.savedAs.peek() };
  return () => {
    if (draft.document.peek() === stored.value && draft.savedAs.peek() === stored.savedAs) return;
    if (unreadable !== null) moveAside(kv, draft.key, unreadable);
    unreadable = null;
    store(kv, draft);
    stored = { value: draft.document.peek(), savedAs: draft.savedAs.peek() };
  };
};

/** The link goes first and comes back last: a write that fails halfway leaves a new document, never a wrong link. */
const store = <T>(kv: KV, draft: Draft<T>): void => {
  const savedAs = draft.savedAs.peek();
  kv.remove(savedAsKey(draft.key));
  kv.set(draft.key, draft.serialize(draft.document.peek()));
  if (savedAs !== null) kv.set(savedAsKey(draft.key), savedAs);
};

/** Load the draft, then save edits after a pause. The returned function writes a pending edit at once. */
const autosave = <T>(kv: KV, draft: Draft<T>): (() => void) => {
  const write = openDraft(kv, draft);
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Storage reports a failed write itself (storage-notice.ts); the edit stays pending for the next attempt. */
  const tryWrite = (): void => {
    try {
      write();
    } catch (error) {
      console.warn(`[asanakit] could not store ${draft.key}`, error);
    }
  };

  effect(() => {
    // Reading both signals here is what subscribes the effect to them.
    void [draft.document.value, draft.savedAs.value];
    clearTimeout(timer);
    timer = setTimeout(tryWrite, DEBOUNCE_MS);
  });
  return () => {
    clearTimeout(timer);
    write();
  };
};

/**
 * Draft autosave: the working pose and the working sheet survive reloads as
 * YAML. Storing YAML (not JSON) means a stale draft fails through the parser's
 * own errors. Returns the flush to call when the page is about to go away.
 */
export const startPersistence = (kv: KV): (() => void) => {
  const flushPose = autosave(kv, poseDraft);
  const flushSheet = autosave(kv, sheetDraft);
  return () => {
    try {
      flushPose();
    } finally {
      flushSheet();
    }
  };
};
