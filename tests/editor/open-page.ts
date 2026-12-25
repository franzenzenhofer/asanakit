import { vi } from 'vitest';
import type { KV } from '../../editor/app/state/kv.js';

/** Boot the app state the way a page load does: fresh modules, then persistence. */
export const openPage = async (kv: KV) => {
  vi.resetModules();
  const doc = await import('../../editor/app/state/doc.js');
  const sheetDoc = await import('../../editor/app/state/sheet-doc.js');
  const { toYaml } = await import('../../editor/app/state/serialize.js');
  const { createCollection } = await import('../../editor/app/state/collection.js');
  const { savePose, saveSheet } = await import('../../editor/app/state/save.js');
  const { startPersistence } = await import('../../editor/app/state/persist.js');
  const collection = createCollection(kv);
  const flush = startPersistence(kv);
  return {
    ...doc,
    ...sheetDoc,
    toYaml,
    flush,
    collection,
    savePose: () => savePose(collection),
    saveSheet: () => saveSheet(collection),
  };
};
