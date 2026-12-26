import { useCallback } from 'preact/hooks';
import { bundledLibrary } from '../../engine/library.js';
import type { ObjectStore } from '../../store/objects.js';
import { useStored } from '../use-stored.js';

const ownSheets = async (store: ObjectStore): Promise<ReadonlySet<string>> =>
  new Set((await store.refs()).filter(({ kind }) => kind === 'sheet').map(({ id }) => id));

/** Tells whether this device has a sheet with this id. Until the store has answered it knows those of the Library. */
export const useOpenable = (): ((id: string) => boolean) => {
  const { answer } = useStored(ownSheets);
  const own = answer && 'value' in answer ? answer.value : undefined;
  return useCallback((id: string) => own?.has(id) === true || bundledLibrary().sheets.has(id), [own]);
};
