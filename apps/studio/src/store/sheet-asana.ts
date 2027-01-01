import { withTrueClaims } from '../engine/claims.js';
import { entryAt, showAsana } from '../engine/step-asana.js';
import type { StepPlace } from '../engine/step-edits.js';
import { entryOf, type WorkingDocuments } from '../engine/work.js';
import type { Scope } from '../remix/scope.js';
import type { Edit, Session, SessionState } from './session.js';
import type { WorkAddress } from './unfinished.js';

type Asana = WorkingDocuments['pose'];
type Sheet = WorkingDocuments['sheet'];
type Entry = ReturnType<typeof entryAt>;

const isSame = (one: Asana, other: Asana): boolean => one === other || JSON.stringify(one) === JSON.stringify(other);

interface OpenedAsana {
  readonly sheet: Session<'sheet'>;
  readonly place: StepPlace;
  readonly scope: Scope;
  /** Called when the sheet is in a state that an undo can lead back to. */
  readonly onStep: () => void;
}

/**
 * An asana inside a sheet, open for changes like one of My work. The session of the sheet keeps everything: a change here is a
 * change of the sheet, and a step for undo here is one of the sheet. As long as nothing is changed, nothing in the sheet is.
 */
export class SheetAsana implements Session<'pose'> {
  readonly #sheet: Session<'sheet'>;
  readonly #place: StepPlace;
  readonly #scope: Scope;
  readonly #onStep: () => void;
  /** The sheet when the asana was opened. Undo ends here: what was done before is not in view. */
  readonly #first: Sheet;
  readonly #original: Entry;
  /** What each entry of the list says that the step has shown. An undo brings an entry back, and with it the asana. */
  readonly #asanas = new WeakMap<Entry, Asana>();
  readonly #listeners = new Set<() => void>();
  /** What the teacher said about the other steps before there was a change. */
  #wantsOthers = false;
  /** How many steps a redo can go. What was undone before the asana was opened is not in view either. */
  #undone = 0;
  #isMoving = false;

  constructor({ sheet, place, scope, onStep }: OpenedAsana) {
    this.#sheet = sheet;
    this.#place = place;
    this.#scope = scope;
    this.#onStep = onStep;
    this.#first = sheet.state.document;
    this.#original = entryAt(this.#first, place);
    this.#asanas.set(this.#original, scope.work.document);
  }

  /**
   * Another sheet can have an asana with the same id, and that one is other work. As long as the sheet does not have the copy that is
   * changed here, it is found where its original is. This never asks the step, which can show another asana once the editor was left.
   */
  get address(): WorkAddress {
    const { id } = this.#scope.work.document;
    const { poses = [] } = this.#sheet.state.document;
    return { ...this.#sheet.address, asana: poses.some((entry) => entry.id === id) ? id : this.#original.id };
  }

  /** What is remembered beside the asana lasts as long as the sheet is open. */
  get closed(): AbortSignal {
    return this.#sheet.closed;
  }

  get base(): Asana | undefined {
    return this.#scope.work.base?.pose;
  }

  get bases(): readonly string[] {
    return this.#sheet.bases;
  }

  get state(): SessionState<'pose'> {
    const { document, canUndo, canRedo, saving, fault } = this.#sheet.state;
    return {
      document: this.#asanaIn(document),
      canUndo: canUndo && !this.#isFirst(document),
      canRedo: canRedo && this.#undone > 0,
      saving,
      ...(fault === undefined ? {} : { fault }),
    };
  }

  /** The other steps with this asana. */
  get others(): readonly StepPlace[] {
    return this.#scope.others;
  }

  /** Whether a change counts for the other steps too. */
  get hasOthers(): boolean {
    const { document } = this.#sheet.state;
    if (this.#isFirst(document)) return this.#wantsOthers;
    return this.others.every((place) => entryAt(document, place).id === this.#scope.work.document.id);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    const stop = this.#sheet.subscribe(listener);
    return () => {
      this.#listeners.delete(listener);
      stop();
    };
  }

  change(edit: Edit<'pose'>): void {
    const { base } = this.#scope.work;
    const places = [this.#place, ...(this.hasOthers ? this.others : [])];
    this.#step(() => this.#sheet.change((sheet, start) => {
      const [now, first] = [this.#asanaIn(sheet), this.#asanaIn(start)];
      const next = withTrueClaims(edit(now, first), now, first);
      if (next.id !== now.id) throw new Error(`an edit cannot turn "${now.id}" into "${next.id}"`);
      // Otherwise a finger that comes back to where it began would leave a copy that says nothing new.
      if (isSame(next, first)) return start;
      const entry = entryOf(next, base);
      this.#asanas.set(entry, next);
      return showAsana(sheet, places, entry);
    }, base === undefined ? [] : [base.text]));
  }

  /** Before the first change it is only remembered. After it the other steps change at once, as a step of its own for undo. */
  toggleOthers(): void {
    const { document } = this.#sheet.state;
    const entry = this.hasOthers ? this.#original : entryAt(document, this.#place);
    this.#wantsOthers = !this.hasOthers;
    if (this.#isFirst(document)) this.#listeners.forEach((listener) => listener());
    else this.#step(() => this.#sheet.change((sheet) => showAsana(sheet, this.others, entry)));
  }

  beginGesture(): void {
    this.#isMoving = true;
    this.#sheet.beginGesture();
  }

  endGesture(): void {
    this.#isMoving = false;
    this.#step(() => this.#sheet.endGesture());
  }

  undo(): void {
    if (this.#isMoving) this.endGesture();
    if (!this.state.canUndo) return;
    this.#undone += 1;
    this.#sheet.undo();
  }

  redo(): void {
    if (!this.state.canRedo) return;
    this.#undone -= 1;
    this.#sheet.redo();
  }

  async save(): Promise<SessionState<'pose'>> {
    await this.#sheet.save();
    return this.state;
  }

  /** The sheet stays open, because somebody still works on it. */
  close(): Promise<SessionState<'pose'>> {
    return this.save();
  }

  /** By its parts: the sheet as a whole can have become a copy with another id meanwhile. */
  #isFirst({ sections, poses }: Sheet): boolean {
    return sections === this.#first.sections && poses === this.#first.poses;
  }

  #asanaIn(sheet: Sheet): Asana {
    return this.#asanas.get(entryAt(sheet, this.#place)) as Asana;
  }

  /** Nothing is looked up while a finger moves. */
  #step(change: () => void): void {
    const before = this.#sheet.state.document;
    change();
    if (this.#sheet.state.document !== before) this.#undone = 0;
    if (!this.#isMoving) this.#onStep();
  }
}
