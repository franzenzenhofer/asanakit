import type { Settings } from '../engine/settings.js';
import { emptySheet, type Work } from '../engine/work.js';
import { newId } from './copy.js';

const NAME = 'New sheet';

/** It has an id for ever, and the name that the teacher typed, or one until they give it a better one. */
export const newSheet = ({ startSide, ...print }: Settings, name = NAME): Work<'sheet'> => emptySheet({ id: newId(name), name, startSide, print });
