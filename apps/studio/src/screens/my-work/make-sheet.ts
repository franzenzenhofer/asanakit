import { newSheet } from '../../remix/new-sheet.js';
import { goTo } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { currentSettings } from '../../store/settings.js';

/** Stores an empty sheet and opens it, to be filled. */
export const makeSheet = async (store: ObjectStore): Promise<void> => {
  const { text, document } = newSheet(await currentSettings());
  await store.change([{ do: 'add', text, origin: 'made-here' }]);
  goTo({ page: 'sheet-builder', id: document.id });
};
