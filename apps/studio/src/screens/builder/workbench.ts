import { createFinder, type AsanaFinder } from '../../engine/found-asanas.js';
import { draftOf, type ReadDraft, type SheetDraft } from '../../engine/sheet-draft.js';
import { addAsana, type PickableAsana } from '../../engine/sheet-edits.js';
import { stepCount } from '../../engine/step-count.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session, SessionState } from '../../store/session.js';

export type Sheet = WorkingDocuments['sheet'];

/** A sheet that somebody works on, with its asanas. */
export interface Workbench {
  readonly session: Session<'sheet'>;
  /** Whether the sheet it was made from can be opened on this device. */
  readonly hasParent: boolean;
  /** It had no step when it was opened. */
  readonly isBlank: boolean;
  /** The sheet at this moment. */
  readonly look: () => SheetDraft;
  /** One step for undo, at the end of the section with this index. */
  readonly add: (asana: PickableAsana, section: number) => Promise<void>;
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

/** An asana is looked up in the background. What somebody changes meanwhile counts: then the asana is added to that. */
const adder = (session: Session<'sheet'>, finder: AsanaFinder) => async (asana: PickableAsana, wanted: number): Promise<void> => {
  const bases = asana.base === undefined ? [] : [asana.base];
  for (;;) {
    const { document } = session.state;
    const section = Math.min(wanted, Math.max(0, (document.sections ?? []).length - 1));
    const next = await addAsana(document, { section, asana, bases: session.bases });
    await finder.learn(next, [...session.bases, ...bases]);
    if (session.state.document === document) return session.change(() => next, bases);
  }
};

export const createWorkbench = async ({ session, hasParent }: Pick<Workbench, 'session' | 'hasParent'>): Promise<Workbench> => {
  const finder = createFinder();
  const addOne = adder(session, finder);
  await finder.learn(session.state.document, session.bases);
  let last: Promise<unknown> = Promise.resolve();
  let seen: ReadDraft | undefined;
  return {
    session,
    hasParent,
    isBlank: stepCount(session.state.document) === 0,
    look: (): SheetDraft => {
      const { document } = session.state;
      if (seen?.document === document) return seen.draft;
      seen = { document, draft: draftOf(document, finder, seen) };
      return seen.draft;
    },
    add: (asana, section): Promise<void> => {
      // One after the other, in the order of the taps. The caller hears of an error, and the next tap still counts.
      const added = last.then(() => addOne(asana, section));
      last = added.catch(() => undefined);
      return added;
    },
    save: () => last.then(() => session.save()),
    close: () => last.then(() => session.close()),
  };
};
