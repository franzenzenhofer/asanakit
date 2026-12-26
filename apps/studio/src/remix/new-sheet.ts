import type { Settings } from '../engine/settings.js';
import { emptySheet, type Work } from '../engine/work.js';
import { newId } from './copy.js';

const NAME = 'New sheet';

/** "New sheet": it has an id for ever, and a name until the teacher gives it a better one. */
export const newSheet = ({ startSide, ...print }: Settings): Work<'sheet'> => emptySheet({ id: newId(NAME), name: NAME, startSide, print });
