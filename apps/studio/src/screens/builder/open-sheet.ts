import { goTo } from '../../router.js';
import { objectStore } from '../../store/opened.js';
import { openSession, type SessionState } from '../../store/session.js';
import { canOpen, findSheet } from '../sheet/load-sheet.js';
import { createWorkbench, type Workbench } from './workbench.js';

interface Left {
  readonly bench: Workbench;
  readonly closing: Promise<SessionState<'sheet'>>;
}

/** Sheets that were left and are not in the store yet, by their ids. */
const left = new Map<string, Left>();

/** Who comes back at once must not read the store before the work from a moment ago is in it. */
const takeBack = async (id: string): Promise<Workbench | undefined> => {
  const known = left.get(id);
  if (known === undefined || (await known.closing).saving !== 'failed') return undefined;
  left.delete(id);
  return known.bench;
};

/** Undefined when this device has no sheet with this id. */
export const openSheet = async (id: string): Promise<Workbench | undefined> => {
  const unstored = await takeBack(id);
  if (unstored !== undefined) return unstored;
  const found = await findSheet(id);
  if (found === undefined) return undefined;
  const session = await openSession(await objectStore(), 'sheet', found.source);
  const [parent] = session.state.document.derivedFrom ?? [];
  return createWorkbench({ session, hasParent: parent !== undefined && await canOpen(parent.id) });
};

/** Stores the last changes. When that fails they are nowhere but here, so the sheet comes back and says why. */
export const leaveSheet = async (bench: Workbench): Promise<void> => {
  const { id } = bench.session.state.document;
  const entry = { bench, closing: bench.close() };
  left.set(id, entry);
  const { saving, document } = await entry.closing;
  if (left.get(id) === entry) left.delete(id);
  if (saving !== 'failed') return;
  // By the id it has now: work that could not go to its old place is a sheet of its own.
  left.set(document.id, entry);
  goTo({ page: 'sheet-builder', id: document.id });
};
