import type { KnownRoute } from '../router.js';
import type { ObjectRef } from '../store/record.js';

export type Addressed = Pick<ObjectRef, 'kind' | 'id'>;

/** The page that shows an object. */
export const viewOf = ({ kind, id }: Addressed): KnownRoute => {
  if (kind === 'collection') return { page: 'collection', id };
  return { page: kind === 'pose' ? 'asana' : 'sheet', id };
};

/** The page on which it is changed. */
export const editorOf = ({ kind, id }: Addressed): KnownRoute => {
  if (kind === 'collection') return { page: 'collection-edit', id };
  return { page: kind === 'pose' ? 'asana-editor' : 'sheet-builder', id };
};
