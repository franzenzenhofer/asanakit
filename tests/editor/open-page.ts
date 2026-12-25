import { vi } from 'vitest';
import { blankPose } from '@franzenzenhofer/asanakit-engine';
import type { KV, StoredKey } from '../../editor/app/state/kv.js';

/** Boot the app state the way a page load does: fresh modules, then persistence. */
export const openPage = async (storage: KV) => {
  vi.resetModules();
  const doc = await import('../../editor/app/state/doc.js');
  const sheetDoc = await import('../../editor/app/state/sheet-doc.js');
  const { toYaml } = await import('../../editor/app/state/serialize.js');
  const { createCollection } = await import('../../editor/app/state/collection.js');
  const { savePose, saveSheet } = await import('../../editor/app/state/save.js');
  const { startPersistence } = await import('../../editor/app/state/persist.js');
  const { unreadableFound, watchedKV, writeFailed } = await import('../../editor/app/state/storage-notice.js');
  const { quarantined } = await import('../../editor/app/state/quarantine.js');
  const { createBackup, readBackup } = await import('../../editor/app/lib/backup.js');
  const { restoreBackup } = await import('../../editor/app/lib/restore.js');
  const kv = watchedKV(storage);
  const collection = createCollection(kv);
  const flush = startPersistence(kv);
  return {
    ...doc,
    ...sheetDoc,
    blankPose,
    toYaml,
    flush,
    collection,
    savePose: () => savePose(collection),
    saveSheet: () => saveSheet(collection),
    unreadableFound,
    writeFailed,
    quarantined: (key: StoredKey) => quarantined(kv, key),
    setAsideTexts: (key: StoredKey) => quarantined(kv, key).map((item) => item.text),
    backup: () => createBackup(kv, new Date('2026-12-25T10:00:00Z')),
    restore: (text: string) => restoreBackup(kv, collection, readBackup(text, 'chosen.json')),
  };
};
