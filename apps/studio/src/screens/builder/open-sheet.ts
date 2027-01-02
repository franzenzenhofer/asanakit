import type { Source, Work } from '../../engine/work.js';
import { seriesCopy } from '../../remix/copy.js';
import { objectStore } from '../../store/opened.js';
import { openSession } from '../../store/session.js';
import { findSheet } from '../sheet/load-sheet.js';
import { createDesk } from '../work/leaving.js';
import { createWorkbench, type Workbench } from './workbench.js';

/** A bundled series stays as it is. The first change makes "Your copy of" it, beside the copies that are there. */
const openSeries = async (source: Source): Promise<Workbench> => {
  const store = await objectStore();
  const taken = (await store.list()).objects.filter(({ kind }) => kind === 'sheet').map(({ name }) => name);
  let series = '';
  const copyOf = (work: Work<'sheet'>): Promise<Work<'sheet'>> => {
    series = work.document.name;
    return seriesCopy(work, taken);
  };
  const session = await openSession(store, 'sheet', source, copyOf);
  return { ...await createWorkbench(session), series };
};

const openSheet = async (id: string): Promise<Workbench | undefined> => {
  const found = await findSheet(id);
  if (found === undefined) return undefined;
  if (found.origin === 'library') return openSeries(found.source);
  return createWorkbench(await openSession(await objectStore(), 'sheet', found.source));
};

export const sheetDesk = createDesk({ find: openSheet, pageFor: (id) => ({ page: 'sheet-builder', id }) });
