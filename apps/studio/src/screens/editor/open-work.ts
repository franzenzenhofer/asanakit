import { objectStore } from '../../store/opened.js';
import { openSession, type Session, type SessionState } from '../../store/session.js';
import { findObject } from '../sheet/load-sheet.js';
import { createDesk } from '../work/leaving.js';

/** An asana that somebody works on. */
export interface AsanaWork {
  readonly session: Session<'pose'>;
  readonly close: () => Promise<SessionState<'pose'>>;
}

/** Of an asana of the Library, and of a received one, the session makes a copy with the first change. */
const openAsana = async (id: string): Promise<AsanaWork | undefined> => {
  const found = await findObject('pose', id);
  if (found === undefined) return undefined;
  const session = await openSession(await objectStore(), 'pose', found.source);
  return { session, close: () => session.close() };
};

export const asanaDesk = createDesk({ find: openAsana, pageFor: (id) => ({ page: 'asana-editor', id }) });
