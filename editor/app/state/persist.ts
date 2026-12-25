import { effect, type Signal } from '@preact/signals';
import { parsePose, parseSheet, type PoseSpecInput, type SheetSpecInput } from '@asanakit/model/index.js';
import { parse as parseYamlRaw, stringify } from 'yaml';
import { loadPose, pose, poseSavedAs } from './doc.js';
import type { KV } from './kv.js';
import { toYaml } from './serialize.js';
import { loadSheet, sheet, sheetSavedAs } from './sheet-doc.js';

const DEBOUNCE_MS = 400;

/** One working document and how it travels to and from storage. */
interface Draft<T> {
  readonly key: string;
  readonly document: Signal<T>;
  /** Which saved entry the document belongs to, stored beside it under its own key. */
  readonly savedAsKey: string;
  readonly savedAs: Signal<string | null>;
  readonly validate: (text: string, source: string) => unknown;
  readonly load: (value: T, savedAs: string | null) => void;
  readonly serialize: (value: T) => string;
}

const poseDraft: Draft<PoseSpecInput> = {
  key: 'asanakit.draft',
  document: pose,
  savedAsKey: 'asanakit.draft.saved-as',
  savedAs: poseSavedAs,
  validate: parsePose,
  load: loadPose,
  serialize: toYaml,
};

const sheetDraft: Draft<SheetSpecInput> = {
  key: 'asanakit.sheet-draft',
  document: sheet,
  savedAsKey: 'asanakit.sheet-draft.saved-as',
  savedAs: sheetSavedAs,
  validate: parseSheet,
  load: loadSheet,
  // Steps may share one object. As YAML aliases they would hit the parser's alias limit on the way back.
  serialize: (value) => stringify(value, { aliasDuplicateObjects: false }),
};

/** The draft round-trips as authored input, not schema output with defaults baked in. */
const restore = <T>(kv: KV, draft: Draft<T>): void => {
  const text = kv.get(draft.key);
  if (text === null) return;
  try {
    draft.validate(text, 'draft');
    draft.load(parseYamlRaw(text) as T, kv.get(draft.savedAsKey));
  } catch (error) {
    console.warn(`[asanakit] discarding unreadable ${draft.key}`, error);
    kv.remove(draft.key);
    kv.remove(draft.savedAsKey);
  }
};

/** The link goes first and comes back last: a write that fails halfway leaves a new document, never a wrong link. */
const store = <T>(kv: KV, draft: Draft<T>): void => {
  const savedAs = draft.savedAs.peek();
  kv.remove(draft.savedAsKey);
  kv.set(draft.key, draft.serialize(draft.document.peek()));
  if (savedAs !== null) kv.set(draft.savedAsKey, savedAs);
};

/** Save edits after a pause; the returned function writes a pending edit at once. */
const autosave = <T>(kv: KV, draft: Draft<T>): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Only real edits are written: a second tab that was merely open must not overwrite a newer draft.
  let stored = { value: draft.document.peek(), savedAs: draft.savedAs.peek() };
  const isStored = (): boolean => draft.document.peek() === stored.value && draft.savedAs.peek() === stored.savedAs;

  const write = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (isStored()) return;
    store(kv, draft);
    stored = { value: draft.document.peek(), savedAs: draft.savedAs.peek() };
  };

  effect(() => {
    // Reading both signals here is what subscribes the effect to them.
    void [draft.document.value, draft.savedAs.value];
    if (timer !== null) clearTimeout(timer);
    timer = isStored() ? null : setTimeout(write, DEBOUNCE_MS);
  });
  return write;
};

/**
 * Draft autosave: the working pose and the working sheet survive reloads as
 * YAML. Storing YAML (not JSON) means a stale draft fails through the parser's
 * own errors. Returns the flush to call when the page is about to go away.
 */
export const startPersistence = (kv: KV): (() => void) => {
  restore(kv, poseDraft);
  restore(kv, sheetDraft);
  const flushPose = autosave(kv, poseDraft);
  const flushSheet = autosave(kv, sheetDraft);
  return () => {
    flushPose();
    flushSheet();
  };
};
