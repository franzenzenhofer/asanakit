import { createFinder, type AsanaFinder } from '../../engine/found-asanas.js';
import { insertParts, type Taken } from '../../engine/insert-parts.js';
import { draftOf, type ReadDraft, type SheetDraft } from '../../engine/sheet-draft.js';
import { addAsana, swapAsana, type PickableAsana } from '../../engine/sheet-edits.js';
import { stepCount } from '../../engine/step-count.js';
import { stepAt, type SheetStep, type StepPlace } from '../../engine/step-edits.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session, SessionState } from '../../store/session.js';
import { addOpenWork } from '../../store/open-work.js';
import { placesOf } from './places.js';

export type Sheet = WorkingDocuments['sheet'];

/** A sheet that somebody works on, with its asanas. */
export interface Workbench {
  readonly session: Session<'sheet'>;
  /** The name of the bundled series that the first change makes a copy of. Undefined for every other sheet. */
  readonly series?: string;
  /** It had no step when it was opened. */
  readonly isBlank: boolean;
  /** The sheet at this moment. */
  readonly look: () => SheetDraft;
  /** One step for undo, at the end of the section with this index. */
  readonly add: (asana: PickableAsana, section: number) => Promise<void>;
  /**
   * One step for undo: this step shows another asana. `onSwapped` is called in the same moment, before anything is drawn, so what
   * is open at the step can stay open.
   */
  readonly swap: (asana: PickableAsana, place: StepPlace, onSwapped: () => void) => Promise<void>;
  /**
   * Looks up the asanas of the sheet as it is now. `add` and `swap` do that themselves. Whoever changes an asana in another way
   * calls this at each step for undo, and waits for it before `look`.
   */
  readonly learn: () => Promise<void>;
  /**
   * One step for undo: parts of another sheet, each asana drawn as it was there. `onInserted` is called in the same moment with the
   * sheet as it was before. It fails when an asana cannot come along, see `isMissingDrawing`, and then nothing has changed.
   */
  readonly insert: (taken: Taken, onInserted: (before: Sheet) => void) => Promise<void>;
  /** What was tapped last still gets into the sheet, and then all of it into the store. */
  readonly save: () => Promise<SessionState<'sheet'>>;
  /** The same as the end of the work. */
  readonly close: () => Promise<SessionState<'sheet'>>;
}

/** A sheet that is open, with its state at the last drawing. */
export interface OpenWork {
  readonly bench: Workbench;
  readonly state: SessionState<'sheet'>;
}

type LateEdit = (sheet: Sheet, bases: readonly string[]) => Promise<Sheet>;

/** Asanas are looked up in the background. What somebody changes meanwhile counts: then the edit is made to that. `bases` are those that it brings. */
const editor = (session: Session<'sheet'>, finder: AsanaFinder) => async (bases: readonly string[], edit: LateEdit, onChanged?: (before: Sheet) => void): Promise<void> => {
  for (;;) {
    const { document } = session.state;
    const next = await edit(document, session.bases);
    await finder.learn(next, [...session.bases, ...bases]);
    if (session.state.document !== document) continue;
    session.change(() => next, bases);
    return onChanged?.(document);
  }
};

const basesOf = ({ base }: PickableAsana): readonly string[] => (base === undefined ? [] : [base]);

const adding = (asana: PickableAsana, wanted: number): LateEdit => (sheet, bases) =>
  addAsana(sheet, { section: Math.min(wanted, Math.max(0, (sheet.sections ?? []).length - 1)), asana, bases });

/** The step itself says where it is when others have moved meanwhile. One that is gone stays gone. */
const swapping = (asana: PickableAsana, step: SheetStep): LateEdit => (sheet, bases) => swapAsana(sheet, placesOf(sheet, new Set([step])), { asana, bases });

interface Turns {
  readonly take: (work: () => Promise<void>) => Promise<void>;
  /** Waits until nothing is left. */
  readonly all: () => Promise<void>;
}

/**
 * Edits that wait for a drawing are in no session yet, so a reload has to wait for them, and a window that is closed has to ask. The
 * session is stored before a reload too, and it knows nothing of them.
 */
const createEdits = (session: Session<'sheet'>, turns: Turns): Pick<Workbench, 'save'> & { readonly edit: Turns['take'] } => {
  let waiting = 0;
  const edit = async (work: () => Promise<void>): Promise<void> => {
    waiting += 1;
    try {
      await turns.take(work);
    } finally {
      waiting -= 1;
    }
  };
  const save = async (): Promise<SessionState<'sheet'>> => {
    await turns.all();
    return session.save();
  };
  addOpenWork(save, session.closed);
  window.addEventListener('beforeunload', (event) => { if (waiting > 0) event.preventDefault(); }, { signal: session.closed });
  return { edit, save };
};

/** One after the other, in the order of the taps. The caller hears of an error, and the next tap still counts. */
const createTurns = (): Turns => {
  let last: Promise<unknown> = Promise.resolve();
  return {
    take: (work): Promise<void> => {
      const changed = last.then(work);
      last = changed.catch(() => undefined);
      return changed;
    },
    all: async (): Promise<void> => {
      let seen: Promise<unknown>;
      // Somebody may tap once more while this waits.
      do {
        seen = last;
        await seen;
      } while (seen !== last);
    },
  };
};

export const createWorkbench = async (session: Session<'sheet'>): Promise<Workbench> => {
  const finder = createFinder();
  const change = editor(session, finder);
  await finder.learn(session.state.document, session.bases);
  const turns = createTurns();
  const { edit, save } = createEdits(session, turns);
  let seen: ReadDraft | undefined;
  return {
    session,
    isBlank: stepCount(session.state.document) === 0,
    look: (): SheetDraft => {
      const { document } = session.state;
      if (seen?.document === document) return seen.draft;
      seen = { document, draft: draftOf(document, finder, seen) };
      return seen.draft;
    },
    add: (asana, section) => edit(() => change(basesOf(asana), adding(asana, section))),
    swap: (asana, place, onSwapped): Promise<void> => {
      const step = stepAt(session.state.document, place);
      return edit(() => change(basesOf(asana), swapping(asana, step), onSwapped));
    },
    insert: (taken, onInserted) => edit(() => change(taken.from.bases, (sheet, bases) => insertParts(sheet, { ...taken, bases }), onInserted)),
    learn: (): Promise<void> => {
      const { document } = session.state;
      return turns.take(() => finder.learn(document, session.bases));
    },
    save,
    close: () => turns.all().then(() => session.close()),
  };
};
