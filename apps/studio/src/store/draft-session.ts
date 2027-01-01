import { withTrueClaims } from '../engine/claims.js';
import { compareWithStart, type StartComparer } from '../engine/same-asana.js';
import { readWork, sourceOf, writeWork, type Source, type Work, type WorkingDocuments } from '../engine/work.js';
import { newVariation } from '../remix/copy.js';
import { Autosave } from './autosave.js';
import { draftIdOf, type AsanaDraft, type DraftSource, type TypedText } from './draft-record.js';
import { StoreError, type StoreFault } from './faults.js';
import { beginGesture, changed, endGesture, redo, startHistory, undo, type History } from './history.js';
import type { ObjectStore } from './objects.js';
import { addOpenWork } from './open-work.js';
import type { Edit, Session, SessionState } from './session.js';
import type { WorkAddress } from './unfinished.js';

type Asana = WorkingDocuments['pose'];

type DraftStore = Pick<ObjectStore, 'change' | 'draft'>;

export interface DraftState extends SessionState<'pose'> {
  /** Whether there is something to save: the asana is another one than at the start. Words that are half typed are none yet. */
  readonly isChanged: boolean;
  readonly typed?: TypedText;
  /** As it is in the store. A Save takes it along and ends it. */
  readonly draft?: AsanaDraft;
}

interface Opened {
  readonly source: DraftSource;
  readonly start: Work<'pose'>;
  readonly now: Asana;
  readonly kept: AsanaDraft | undefined;
}

/** What is written together. */
interface Kept {
  readonly document: Asana;
  readonly typed: TypedText | undefined;
}

/**
 * An asana that is being changed. What is done here goes into its draft and nowhere else: only a Save, see `remix/save.ts`, brings
 * it into a sheet. Whoever leaves finds it again, also when the browser was closed.
 */
export class DraftSession implements Session<'pose'> {
  readonly #store: DraftStore;
  readonly #source: DraftSource;
  readonly #start: Work<'pose'>;
  readonly #comparer: StartComparer;
  readonly #listeners = new Set<() => void>();
  readonly #closed = new AbortController();
  readonly #autosave = new Autosave({
    isUnsaved: (): boolean => this.#isUnsaved,
    hasFailed: (): boolean => this.#fault !== undefined,
    write: (): Promise<void> => this.#writeOnce(),
    onEnd: (): void => this.#tell(),
  });

  #history: History<Asana>;
  #typed: TypedText | undefined;
  #written: Kept;
  #draft: AsanaDraft | undefined;
  #fault: StoreFault | undefined;

  constructor(store: DraftStore, { source, start, now, kept }: Opened) {
    this.#store = store;
    this.#source = source;
    this.#start = start;
    this.#comparer = compareWithStart(start.document);
    this.#history = startHistory(now);
    this.#typed = kept?.typed;
    this.#draft = kept;
    this.#written = { document: now, typed: kept?.typed };
    this.#autosave.watchPage(this.#closed.signal);
    addOpenWork(() => this.save(), this.#closed.signal);
  }

  /** The asana that a variation is made from. */
  get base(): Asana | undefined {
    return this.#start.base?.pose;
  }

  get bases(): readonly string[] {
    return this.#start.base === undefined ? [] : [this.#start.base.text];
  }

  /** Where the original is: the draft is found there. */
  get address(): WorkAddress {
    const { id, at } = this.#source;
    return at === undefined ? { kind: 'pose', id } : { kind: 'sheet', id: at.sheet, asana: id };
  }

  get closed(): AbortSignal {
    return this.#closed.signal;
  }

  get state(): DraftState {
    const { past, present, future, gesture } = this.#history;
    const fault = this.#isUnsaved ? this.#fault : undefined;
    const isWaiting = this.#isUnsaved || this.#autosave.isRunning;
    return {
      document: present, isChanged: gesture === undefined ? !this.#comparer.isStart(present) : present !== this.#start.document,
      canUndo: past.length > 0 || gesture !== undefined, canRedo: future.length > 0,
      ...(fault === undefined ? { saving: isWaiting ? 'waiting' : 'saved' } : { saving: 'failed', fault }),
      ...(this.#typed === undefined ? {} : { typed: this.#typed }),
      ...(this.#draft === undefined ? {} : { draft: this.#draft }),
    };
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  change(edit: Edit<'pose'>): void {
    const { present, gesture = present } = this.#history;
    const next = edit(present, gesture);
    if (next.id !== present.id) throw new Error(`an edit cannot turn "${present.id}" into "${next.id}"`);
    const keepsClaims = JSON.stringify(next.expect) === JSON.stringify(present.expect);
    const isBack = this.#history.gesture === undefined && keepsClaims && this.#comparer.hasStartBody(next);
    this.#go(changed(this.#history, isBack ? this.#start.document : withTrueClaims(next, present, gesture)));
  }

  /** Words that are no asana yet. Undefined when they are one now, or were given up. */
  type(typed: TypedText | undefined): void {
    this.#typed = typed;
    this.#touch();
  }

  beginGesture(): void {
    this.#go(beginGesture(this.#history));
  }

  endGesture(): void {
    const ended = endGesture(this.#history);
    const isBack = ended !== this.#history && this.#comparer.hasStartBody(ended.present);
    this.#go(isBack ? { ...ended, present: this.#start.document } : ended);
  }

  undo(): void {
    this.#go(undo(this.#history));
  }

  redo(): void {
    this.#go(redo(this.#history));
  }

  /** "Discard changes": the asana is what it was at the start, and the draft goes. The function it gives back is the Undo of that. */
  discard(): () => void {
    const typed = this.#typed;
    this.endGesture();
    const before = this.#history;
    this.#typed = undefined;
    this.#go(changed(before, this.#start.document));
    this.#touch();
    return () => {
      this.#typed = typed;
      this.#go(before);
      this.#touch();
    };
  }

  /** Writes the draft at once. It never writes over the one of another tab: then this fails, and `keepMine` is the answer. */
  async save(): Promise<DraftState> {
    await this.#autosave.untilDone();
    return this.state;
  }

  /** When another tab has changed or ended the draft: what is on this screen counts. */
  async keepMine(): Promise<DraftState> {
    this.#draft = await this.#store.draft(draftIdOf(this.#source));
    return this.save();
  }

  /** The end of the work. When the draft cannot be written the session stays open, and the answer says so: the work is nowhere else. */
  async close(): Promise<DraftState> {
    await this.save();
    if (!this.#isUnsaved) this.#closed.abort();
    return this.state;
  }

  get #isUnsaved(): boolean {
    return this.#history.present !== this.#written.document || this.#typed !== this.#written.typed;
  }

  #go(history: History<Asana>): void {
    if (this.#closed.signal.aborted) throw new Error('this session is closed');
    if (history === this.#history) return;
    this.#history = history;
    this.#touch();
  }

  #touch(): void {
    this.#autosave.touch();
    this.#tell();
  }

  #tell(): void {
    for (const listener of this.#listeners) listener();
  }

  async #writeOnce(): Promise<void> {
    const kept = { document: this.#history.present, typed: this.#typed };
    try {
      this.#draft = await this.#put(kept);
      this.#written = kept;
      this.#fault = undefined;
    } catch (error) {
      if (!(error instanceof StoreError)) throw error;
      this.#fault = error.fault;
    }
  }

  async #put({ document, typed }: Kept): Promise<AsanaDraft | undefined> {
    const was = this.#draft;
    if (typed === undefined && this.#comparer.isStart(document)) {
      if (was !== undefined) await this.#store.change([{ do: 'end-draft', was }]);
      return undefined;
    }
    const [draft] = await this.#store.change([{ do: 'keep-draft', was, draft: this.#draftOf({ document, typed }) }]);
    return draft;
  }

  #draftOf({ document, typed }: Kept): AsanaDraft {
    const { base } = this.#start;
    const now: Source = { text: writeWork(document, base), ...(base === undefined ? {} : { base: base.text }) };
    return {
      id: draftIdOf(this.#source), source: this.#source, name: document.name, start: sourceOf(this.#start), now,
      ...(typed === undefined ? {} : { typed }), changedAt: new Date().toISOString(),
    };
  }
}

export interface Draftable {
  readonly source: DraftSource;
  readonly original: Source;
  /** An own asana is changed itself. Of any other one, of the Library or of somebody else, a Save makes a variation. */
  readonly isMine: boolean;
}

/** Opens an asana for changes, where they were left when it has a draft. Opening alone stores nothing. */
export const openDraft = async (store: DraftStore, { source, original, isMine }: Draftable): Promise<DraftSession> => {
  const kept = await store.draft(draftIdOf(source));
  if (kept !== undefined) {
    const [start, now] = await Promise.all([readWork('pose', kept.start), readWork('pose', kept.now)]);
    // What is written later goes on from here, and a Save must know which version this was made from.
    return new DraftSession(store, { source: kept.source, start, now: now.document, kept });
  }
  const work = await readWork('pose', original);
  const start = isMine ? work : await newVariation(work);
  return new DraftSession(store, { source, start, now: start.document, kept });
};
