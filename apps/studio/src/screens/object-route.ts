import type { KnownRoute } from '../router.js';
import type { DraftSource } from '../store/draft-record.js';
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

/** The page on which a draft goes on: where it was begun. */
export const draftPageOf = ({ id, at }: Pick<DraftSource, 'id' | 'at'>): KnownRoute =>
  (at === undefined ? { page: 'asana-editor', id } : { page: 'sheet-asana', id: at.sheet, ...at.place });
