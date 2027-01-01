import { objectStore } from '../../store/opened.js';
import { openSession } from '../../store/session.js';
import { findSheet } from '../sheet/load-sheet.js';
import { createDesk } from '../work/leaving.js';
import { createWorkbench, type Workbench } from './workbench.js';

const openSheet = async (id: string): Promise<Workbench | undefined> => {
  const found = await findSheet(id);
  if (found === undefined) return undefined;
  return createWorkbench(await openSession(await objectStore(), 'sheet', found.source, id));
};

export const sheetDesk = createDesk({ find: openSheet, pageFor: (id) => ({ page: 'sheet-builder', id }) });
