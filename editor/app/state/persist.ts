import { effect, type Signal } from '@preact/signals';
import { parsePose, parseSheet, type PoseSpecInput, type SheetSpecInput } from '@asanakit/model/index.js';
import { parse as parseYamlRaw, stringify } from 'yaml';
import { loadPose, pose } from './doc.js';
import type { KV } from './kv.js';
import { toYaml } from './serialize.js';
import { loadSheet, sheet } from './sheet-doc.js';

const DEBOUNCE_MS = 400;

/** One working document and how it travels to and from storage. */
interface Draft<T> {
  readonly key: string;
  readonly document: Signal<T>;
  readonly validate: (text: string, source: string) => unknown;
  readonly load: (value: T) => void;
  readonly serialize: (value: T) => string;
}

const poseDraft: Draft<PoseSpecInput> = {
  key: 'asanakit.draft',
  document: pose,
  validate: parsePose,
  load: loadPose,
  serialize: toYaml,
};

const sheetDraft: Draft<SheetSpecInput> = {
  key: 'asanakit.sheet-draft',
  document: sheet,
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
    draft.load(parseYamlRaw(text) as T);
  } catch (error) {
    console.warn(`[asanakit] discarding unreadable ${draft.key}`, error);
    kv.remove(draft.key);
  }
};

/** Save edits after a pause; the returned function writes a pending edit at once. */
const autosave = <T>(kv: KV, draft: Draft<T>): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Only real edits are written: a second tab that was merely open must not overwrite a newer draft.
  let saved = draft.document.peek();

  const write = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const value = draft.document.peek();
    if (value === saved) return;
    kv.set(draft.key, draft.serialize(value));
    saved = value;
  };

  effect(() => {
    const value = draft.document.value;
    if (timer !== null) clearTimeout(timer);
    timer = value === saved ? null : setTimeout(write, DEBOUNCE_MS);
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
