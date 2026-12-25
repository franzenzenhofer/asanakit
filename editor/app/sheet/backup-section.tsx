import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { createBackup, readBackup } from '../lib/backup.js';
import { downloadText } from '../lib/download.js';
import { askToKeepStorage } from '../lib/keep-storage.js';
import { describeRestore, restoreBackup } from '../lib/restore.js';
import { pickTextFile } from '../lib/upload.js';
import { collection, kv } from '../state/app.js';
import { allQuarantined } from '../state/quarantine.js';

const downloadBackup = (): string => {
  const now = new Date();
  downloadText(createBackup(kv, now), `asanakit-backup-${now.toISOString().slice(0, 10)}.json`, 'application/json');
  return 'Backup made. Look for it in your downloads and keep it somewhere safe.';
};

const restoreFromFile = async (): Promise<string> => {
  const picked = await pickTextFile('.json,application/json');
  if (picked === null) return '';
  const result = restoreBackup(kv, collection, readBackup(picked.text, picked.name));
  void askToKeepStorage(navigator.storage);
  return describeRestore(result);
};

const unreadableNote = (count: number): string =>
  count === 1
    ? '1 saved item could not be read. It is kept on this device, and the backup file contains it.'
    : `${count} saved items could not be read. They are kept on this device, and the backup file contains them.`;

/** All of the teacher's work into one file, and back. */
export const BackupSection = (): JSX.Element => {
  const [message, setMessage] = useState('');
  const unreadable = allQuarantined(kv).length;

  const act = (action: () => string | Promise<string>): void => {
    void (async (): Promise<void> => {
      try {
        setMessage(await action());
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    })();
  };

  return (
    <section class="backup" aria-label="Backup">
      <div class="section-h"><h2>Backup</h2></div>
      <p>One file with all your poses and sheets. Open it on a new phone to get everything back.</p>
      <div class="detail-actions">
        <button class="btn" onClick={() => act(downloadBackup)}>Download backup</button>
        <button class="btn" onClick={() => act(restoreFromFile)}>Restore backup</button>
      </div>
      {unreadable > 0 && <p role="note">{unreadableNote(unreadable)}</p>}
      <p role="status">{message}</p>
    </section>
  );
};
