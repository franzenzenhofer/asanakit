import { emptyCollection, type Work } from '../engine/work.js';
import { newId } from './copy.js';

const NAME = 'New collection';

/** "New collection": like a new sheet it has an id for ever, and a name until the teacher gives it a better one. */
export const newCollection = (): Work<'collection'> => emptyCollection({ id: newId(NAME), name: NAME });
