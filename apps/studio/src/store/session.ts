import { withTrueClaims } from '../engine/claims.js';
import type { DocumentKind } from '../engine/documents.js';
import { readWork, writeWork, type Source, type Work, type WorkingDocuments } from '../engine/work.js';
import { copyBeside, newId, ownCopy } from '../remix/copy.js';
import type { Draft } from './change.js';
import { StoreError, type StoreFault } from './faults.js';
import { beginGesture, changed, endGesture, mapHistory, redo, startHistory, undo, type History } from './history.js';
import type { ObjectStore } from './objects.js';
import { addOpenWork } from './open-work.js';
import { refOf, type ObjectRef, type StoredObject } from './record.js';
import type { WorkAddress } from './unfinished.js';

/** Work is stored when the hands have rested this long, in milliseconds. With the writing it is less than half a second. */
const REST = 300;

/** While somebody works on and on, one state in this time becomes an earlier version, in milliseconds. */
const VERSION_PACE = 10 * 60_000;

/** The place in the store is not, or no longer, the one of this work. So the work gets an object of its own. */
const SEPARATING: ReadonlySet<StoreFault['code']> = new Set(['changed-elsewhere', 'gone', 'taken', 'unreadable']);

/** What a screen shows of a session. */
export interface SessionState<Kind extends DocumentKind> {
  /** Whole and without defaults. Of a read-only object it is the copy from the start, which nobody has stored yet. */
  readonly document: WorkingDocuments[Kind];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** `failed`: the work is only in this tab, and `fault` says why. The next change or `save` tries again. */
  readonly saving: 'saved' | 'waiting' | 'failed';
  readonly fault?: StoreFault;
  /** The object in the store. Missing as long as nothing of a copy was changed. */
  readonly stored?: StoredObject;
  /** The work goes on in a copy, because `from` was changed or removed elsewhere. What is stored there was not touched. */
  readonly moved?: { readonly from: ObjectRef; readonly why: StoreFault['code'] };
}

/** `start` is the document at the beginning of the gesture, or the present one outside of a gesture. */
export type Edit<Kind extends DocumentKind> =
  (document: WorkingDocuments[Kind], start: WorkingDocuments[Kind]) => WorkingDocuments[Kind];

interface Opened<Kind extends DocumentKind> {
  readonly work: Work<Kind>;
  /** Missing for a copy that nobody has stored yet. */
  readonly stored: StoredObject | undefined;
  /** The id in the address of what was opened. A copy of it has another one. */
  readonly from: string;
}

/**
 * One asana or one sheet that is being changed: its steps for undo and redo, and its way into the store. What is in memory
 * is never lost to a failure, and never written over the work of another tab.
 */
export class ObjectSession<Kind extends DocumentKind> {
  readonly #store: Pick<ObjectStore, 'change'>;
  readonly #kind: Kind;
  readonly #opened: Work<Kind>;
  readonly #from: string;
  readonly #listeners = new Set<() => void>();
  readonly #closed = new AbortController();
  #history: History<WorkingDocuments[Kind]>;
  /** The document that needs no writing: the stored one, or a copy as long as it says the same as its original. */
  #saved: WorkingDocuments[Kind];
  #stored: StoredObject | undefined;
  #fault: StoreFault | undefined;
  #moved: SessionState<Kind>['moved'];
  /** Whether somebody may have taken the stored state along: it was there before, or `save` was called for it. */
  #isVersion = true;
  #versionAt = Date.now();
  /** The bases of all variations this sheet had in the session. One that was taken out can come back by an undo. */
  readonly #bases: Set<string>;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #running: Promise<void> | undefined;

  constructor(store: Pick<ObjectStore, 'change'>, kind: Kind, { work, stored, from }: Opened<Kind>) {
    this.#store = store;
    this.#kind = kind;
    this.#opened = work;
    this.#from = from;
    this.#bases = new Set(work.bases);
    this.#stored = stored;
    this.#saved = work.document;
    this.#history = startHistory(work.document);
    this.#watchPage();
    addOpenWork(() => this.save(), this.#closed.signal);
  }

  /** The asana that a variation is made from. */
  get base(): WorkingDocuments['pose'] | undefined {
    return this.#opened.base?.pose;
  }

  /** The texts of the asanas that the variations in a sheet are made from, for drawing it with `drawableSheet`. */
  get bases(): readonly string[] {
    return [...this.#bases];
  }

  /**
   * Which work this is, for what a screen remembers of it while the page is loaded. A copy that nobody has stored yet is found where
   * its original is. The address becomes another one when the copy is stored, and with the id, see `moved`.
   */
  get address(): WorkAddress {
    return { kind: this.#kind, id: this.#stored === undefined ? this.#from : this.#history.present.id };
  }

  /** Aborted at the end of the work, for what goes on beside it for as long. */
  get closed(): AbortSignal {
    return this.#closed.signal;
  }

  get state(): SessionState<Kind> {
    const { past, present, future, gesture } = this.#history;
    const fault = this.#isUnsaved ? this.#fault : undefined;
    const isWaiting = this.#isUnsaved || this.#running !== undefined;
    return {
      document: present,
      canUndo: past.length > 0 || gesture !== undefined,
      canRedo: future.length > 0,
      ...(fault === undefined ? { saving: isWaiting ? 'waiting' : 'saved' } : { saving: 'failed', fault }),
      ...(this.#stored === undefined ? {} : { stored: this.#stored }),
      ...(this.#moved === undefined ? {} : { moved: this.#moved }),
    };
  }

  /** Calls the listener after every change of the state. The function it gives back ends that. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  /**
   * One step for undo, or one event of the gesture that goes on. An edit that puts a variation into a sheet brings the text
   * of its base along, because the original may be gone or another version by now.
   */
  change(edit: Edit<Kind>, bases: readonly string[] = []): void {
    const { present, gesture = present } = this.#history;
    const next = this.#checked(edit(present, gesture));
    if (next.id !== present.id || next.kind !== present.kind) throw new Error(`an edit cannot turn "${present.id}" into "${next.id}"`);
    for (const base of bases) this.#bases.add(base);
    this.#go(changed(this.#history, next));
  }

  /** What an asana says of itself stays true with every step, see `withTrueClaims`. */
  #checked(next: WorkingDocuments[Kind]): WorkingDocuments[Kind] {
    const { present, gesture = present } = this.#history;
    if (next.kind === 'sheet' || next.kind === 'collection') return next;
    return withTrueClaims(next, present as WorkingDocuments['pose'], gesture as WorkingDocuments['pose']) as WorkingDocuments[Kind];
  }

  beginGesture(): void {
    this.#go(beginGesture(this.#history));
  }

  endGesture(): void {
    this.#go(endGesture(this.#history));
  }

  undo(): void {
    this.#go(undo(this.#history));
  }

  redo(): void {
    this.#go(redo(this.#history));
  }

  /**
   * Stores at once what is not stored yet: for "Retry", and before the object leaves the device, such as when it is
   * shared. The stored state counts as a version from then on.
   */
  async save(): Promise<SessionState<Kind>> {
    do await this.#write(); while (this.#isUnsaved && this.#fault === undefined);
    if (!this.#isUnsaved) this.#isVersion = true;
    return this.state;
  }

  /** The end of the work. When storing fails the session stays open, and the answer says so: the work is nowhere else. */
  async close(): Promise<SessionState<Kind>> {
    await this.save();
    if (!this.#isUnsaved) this.#closed.abort();
    return this.state;
  }

  get #isUnsaved(): boolean {
    return this.#history.present !== this.#saved;
  }

  #go(history: History<WorkingDocuments[Kind]>): void {
    if (this.#closed.signal.aborted) throw new Error('this session is closed');
    if (history === this.#history) return;
    this.#history = history;
    clearTimeout(this.#timer);
    this.#timer = this.#isUnsaved ? setTimeout(() => void this.#write(), REST) : undefined;
    this.#tell();
  }

  #tell(): void {
    for (const listener of this.#listeners) listener();
  }

  /** There is never a second write beside the one that runs. Whoever asks meanwhile waits for that one. */
  #write(): Promise<void> {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (this.#isUnsaved) this.#running ??= this.#writeAll();
    return this.#running ?? Promise.resolve();
  }

  /** Goes on until the present document is stored, but leaves work that is still moving to its own rest. */
  async #writeAll(): Promise<void> {
    try {
      do await this.#writeOnce(); while (this.#isUnsaved && this.#fault === undefined && this.#timer === undefined);
    } finally {
      this.#running = undefined;
      this.#tell();
    }
  }

  async #writeOnce(): Promise<void> {
    const document = this.#history.present;
    try {
      this.#stored = await this.#put(this.#draftOf(document));
      for (const base of this.#stored.bases ?? []) this.#bases.add(base);
      this.#saved = document;
      this.#fault = undefined;
    } catch (error) {
      if (!(error instanceof StoreError)) throw error;
      if (SEPARATING.has(error.fault.code)) await this.#separate(error.fault.code);
      else this.#fault = error.fault;
    }
  }

  /** A document that is again what it was when it was opened gets back its text letter by letter, comments included. */
  #draftOf(document: WorkingDocuments[Kind]): Draft {
    const { document: first, text, base } = this.#opened;
    return {
      text: document === first ? text : writeWork(document, base), origin: 'made-here', bases: this.bases,
      ...(base === undefined ? {} : { base: base.text }),
    };
  }

  async #put(draft: Draft): Promise<StoredObject> {
    const was = this.#stored;
    if (was?.text === draft.text) return was;
    const keepsVersion = was === undefined || this.#isVersion || Date.now() - this.#versionAt >= VERSION_PACE;
    const [stored] = await this.#store.change([was === undefined ? { do: 'add', ...draft } : { do: keepsVersion ? 'replace' : 'amend', was, ...draft }]);
    if (keepsVersion) this.#versionAt = Date.now();
    this.#isVersion = false;
    return stored;
  }

  /** Every step becomes one of the new object, so undo and redo go on as before. */
  async #separate(why: StoreFault['code']): Promise<void> {
    const was = this.#stored;
    const become = was === undefined ? this.#underNewId() : await copyBeside(await readWork(this.#kind, was));
    this.#history = mapHistory(this.#history, become);
    this.#stored = undefined;
    this.#fault = undefined;
    if (was !== undefined) this.#moved = { from: refOf(was), why };
  }

  /** For a new object whose random id somebody has already. */
  #underNewId(): (state: WorkingDocuments[Kind]) => WorkingDocuments[Kind] {
    const id = newId(this.#history.present.name);
    return (state) => ({ ...state, id });
  }

  /** A phone may end a hidden page without another word, so hiding is the last moment that is sure to come. */
  #watchPage(): void {
    const { signal } = this.#closed;
    const store = (): void => void this.#write();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store(); }, { signal });
    window.addEventListener('pagehide', store, { signal });
    window.addEventListener('beforeunload', (event) => { if (this.state.saving === 'failed') event.preventDefault(); }, { signal });
  }
}

/**
 * What a screen works with: everything about a session that is public. An asana inside a sheet has the same, see
 * `sheet-asana.ts`, so no field and no button knows the difference.
 */
export type Session<Kind extends DocumentKind> = Pick<ObjectSession<Kind>, keyof ObjectSession<Kind>>;

const isOwn = (object: Source | StoredObject): object is StoredObject => 'origin' in object && object.origin === 'made-here';

/**
 * Opens an object for changes. One that was made here is changed in its place. A received one, or a text of the library,
 * stays as it is: the session works on a copy with the bases it brings, and the first change stores that. Opening alone stores nothing.
 * `address` is the id it was opened by, where that is not its own.
 */
export const openSession = async <Kind extends DocumentKind>(
  store: Pick<ObjectStore, 'change'>, kind: Kind, object: Source | StoredObject, address?: string,
): Promise<Session<Kind>> => {
  const work = await readWork(kind, object);
  if (isOwn(object)) return new ObjectSession(store, kind, { work, stored: object, from: object.id });
  return new ObjectSession(store, kind, { work: await ownCopy(work), stored: undefined, from: address ?? work.document.id });
};
