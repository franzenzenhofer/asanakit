import { checkedDocument } from '../../engine/documents.js';
import { objectStore } from '../../store/opened.js';
import { openSession, type Session, type SessionState } from '../../store/session.js';
import { findObject, type FoundObject } from '../sheet/load-sheet.js';
import { justMade } from '../sheet/use-make-own.js';
import { createDesk } from '../work/leaving.js';

/** The asana that sheets show already. */
interface Original {
  readonly id: string;
  /** Whether it is the one that is changed. Of the others, those of the Library and received ones, a copy is changed. */
  readonly isOwn: boolean;
  /** Of what was opened, to know whether anything has changed. */
  readonly hash?: string;
}

/** Whoever has just made a copy is still busy with its original: the sheets that count are those of that one. */
const originalOf = ({ origin, source }: FoundObject, { state: { document }, base }: Session<'pose'>): Original => {
  const hash = 'hash' in source ? { hash: source.hash } : {};
  const parent = document.derivedFrom?.[0] ?? base;
  if (justMade.value === document.id && parent !== undefined) return { id: parent.id, isOwn: false, ...hash };
  return origin === 'made-here' ? { id: document.id, isOwn: true, ...hash } : { id: checkedDocument(source.text).id, isOwn: false, ...hash };
};

/** An asana that somebody works on. */
export interface AsanaWork {
  readonly original: Original;
  readonly session: Session<'pose'>;
  readonly close: () => Promise<SessionState<'pose'>>;
}

/** Of an asana of the Library, and of a received one, the session makes a copy with the first change. */
const openAsana = async (id: string): Promise<AsanaWork | undefined> => {
  const found = await findObject('pose', id);
  if (found === undefined) return undefined;
  const session = await openSession(await objectStore(), 'pose', found.source);
  return { original: originalOf(found, session), session, close: () => session.close() };
};

export const asanaDesk = createDesk({ find: openAsana, pageFor: (id) => ({ page: 'asana-editor', id }) });
