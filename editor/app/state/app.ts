import { browserKV } from './kv.js';
import { createCollection } from './collection.js';
import { watchedKV } from './storage-notice.js';

/** App-wide singletons: one storage, one collection. */
export const kv = watchedKV(browserKV());
export const collection = createCollection(kv);
