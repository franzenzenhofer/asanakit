import { readSheet } from '../../engine/sheet-reading.js';
import { writeWork } from '../../engine/work.js';
import type { Session } from '../../store/session.js';
import { sheetLoader, type OpenSheet } from '../sheet/load-sheet.js';
import { createDesk, type Work } from '../work/leaving.js';

/** What the print preview shows. */
export interface OpenPrint {
  readonly open: OpenSheet;
  /** Choices that could not be stored when the page was left. They are nowhere else, so the page goes on with them. */
  readonly unstored?: Session<'sheet'>;
}

interface PrintWork extends Work {
  readonly open: OpenSheet;
  readonly session: Session<'sheet'>;
}

/** Only what was left and not stored is found here. Everything else comes from the store or the library. */
const desk = createDesk<PrintWork>({ find: () => Promise.resolve(undefined), pageFor: (id) => ({ page: 'sheet-print', id }) });

export const leavePrint = (open: OpenSheet, session: Session<'sheet'>): Promise<void> =>
  desk.leave({ open, session, close: () => session.close() });

const goOn = async ({ open, session }: PrintWork): Promise<OpenPrint> => {
  const source = { text: writeWork(session.state.document), bases: session.bases };
  return { open: { ...open, source, reading: await readSheet(source) }, unstored: session };
};

/** Follows the store until something is chosen: from then on the sheet on the screen is the one that counts. */
export const printLoader = (id: string, isHeld: () => boolean): (() => Promise<OpenPrint | undefined>) => {
  const find = sheetLoader(id);
  let last: OpenPrint | undefined;
  return async () => {
    if (isHeld() || last?.unstored !== undefined) return last;
    const left = await desk.open(id);
    const found = left === undefined ? await find() : undefined;
    const next = left === undefined ? found && { open: found } : await goOn(left);
    // The first choice may have come while the store was asked.
    if (!isHeld()) last = next;
    return last;
  };
};
