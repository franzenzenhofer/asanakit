import { vi } from 'vitest';
import { blankPose, blankSheet } from '@franzenzenhofer/asanakit-engine';
import type { KV, StoredKey } from '../app/state/kv.js';

/** The modules of the app as a page load finds them: nothing in their state yet. */
const loadApp = async () => {
  vi.resetModules();
  const doc = await import('../app/state/doc.js');
  const sheetDoc = await import('../app/state/sheet-doc.js');
  return {
    state: { ...doc, ...sheetDoc },
    ...await import('../app/state/collection.js'),
    ...await import('../app/state/save.js'),
    ...await import('../app/state/persist.js'),
    ...await import('../app/state/storage-notice.js'),
    ...await import('../app/state/quarantine.js'),
    ...await import('../app/lib/backup.js'),
    ...await import('../app/lib/restore.js'),
    ...await import('../app/lib/open-document.js'),
  };
};

/** Boot the app state the way a page load does: fresh modules, then persistence. */
export const openPage = async (storage: KV) => {
  const app = await loadApp();
  const { createCollection, watchedKV, startPersistence, savePose, saveSheet, quarantined } = app;
  const kv = watchedKV(storage);
  const collection = createCollection(kv);
  const flush = startPersistence(kv);
  return {
    ...app.state,
    blankPose,
    blankSheet,
    flush,
    collection,
    savePose: () => savePose(collection),
    saveSheet: () => saveSheet(collection),
    unopenedMessage: app.unopenedMessage,
    closeUnopened: app.closeUnopened,
    openLink: app.openLink,
    openText: app.openText,
    writeFailed: app.writeFailed,
    dismissWriteFailure: app.dismissWriteFailure,
    quarantined: (key: StoredKey) => quarantined(kv, key),
    setAsideTexts: (key: StoredKey) => quarantined(kv, key).map((item) => item.text),
    backup: () => app.createBackup(kv, new Date('2026-12-25T10:00:00Z')),
    restore: (text: string) => app.restoreBackup(kv, collection, app.readBackup(text, 'chosen.json')),
  };
};
