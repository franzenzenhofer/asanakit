import { createFinder, type AsanaFinder } from '../../engine/found-asanas.js';
import { draftOf, type ReadDraft, type SheetDraft } from '../../engine/sheet-draft.js';
import { addAsana, swapAsana, type PickableAsana } from '../../engine/sheet-edits.js';
import { stepCount } from '../../engine/step-count.js';
import { stepAt, type SheetStep, type StepPlace } from '../../engine/step-edits.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session, SessionState } from '../../store/session.js';
import { placesOf } from './places.js';

export type Sheet = WorkingDocuments['sheet'];

/** A sheet that somebody works on, with its asanas. */
export interface Workbench {
  readonly session: Session<'sheet'>;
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

/** An asana is looked up in the background. What somebody changes meanwhile counts: then the edit is made to that. */
const editor = (session: Session<'sheet'>, finder: AsanaFinder) => async (asana: PickableAsana, edit: LateEdit, onChanged?: () => void): Promise<void> => {
  const bases = asana.base === undefined ? [] : [asana.base];
  for (;;) {
    const { document } = session.state;
    const next = await edit(document, session.bases);
    await finder.learn(next, [...session.bases, ...bases]);
    if (session.state.document !== document) continue;
    session.change(() => next, bases);
    return onChanged?.();
  }
};

const adding = (asana: PickableAsana, wanted: number): LateEdit => (sheet, bases) =>
  addAsana(sheet, { section: Math.min(wanted, Math.max(0, (sheet.sections ?? []).length - 1)), asana, bases });

/** The step itself says where it is when others have moved meanwhile. One that is gone stays gone. */
const swapping = (asana: PickableAsana, step: SheetStep): LateEdit => (sheet, bases) => swapAsana(sheet, placesOf(sheet, new Set([step])), { asana, bases });

export const createWorkbench = async (session: Session<'sheet'>): Promise<Workbench> => {
  const finder = createFinder();
  const change = editor(session, finder);
  await finder.learn(session.state.document, session.bases);
  let last: Promise<unknown> = Promise.resolve();
  /** One after the other, in the order of the taps. The caller hears of an error, and the next tap still counts. */
  const inTurn = (work: () => Promise<void>): Promise<void> => {
    const changed = last.then(work);
    last = changed.catch(() => undefined);
    return changed;
  };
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
    add: (asana, section) => inTurn(() => change(asana, adding(asana, section))),
    swap: (asana, place, onSwapped): Promise<void> => {
      const step = stepAt(session.state.document, place);
      return inTurn(() => change(asana, swapping(asana, step), onSwapped));
    },
    save: () => last.then(() => session.save()),
    close: () => last.then(() => session.close()),
  };
};
