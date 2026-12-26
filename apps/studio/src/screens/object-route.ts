import type { KnownRoute } from '../router.js';
import type { ObjectRef } from '../store/record.js';

/** The page that shows an object. */
export const viewOf = ({ kind, id }: Pick<ObjectRef, 'kind' | 'id'>): KnownRoute => {
  if (kind === 'collection') return { page: 'collection', id };
  return { page: kind === 'pose' ? 'asana' : 'sheet', id };
};
