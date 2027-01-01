/** Makes the one file with everything the teacher has, and reads it back before anybody relies on it. */
import { backupText, wrongInBackup } from '../engine/backup-file.js';
import { LARGEST_FILE } from '../engine/received-file.js';
import { backupOf, dayOf, type Backup } from '../store/backup-age.js';
import type { StoredWork } from '../store/objects.js';
import type { SavedFile } from './save-file.js';

export type BackupFault =
  /** Import would refuse the file, so it is worth nothing. */
  | { readonly code: 'too-large' }
  /** In the words of whoever found it: the file could not be written, or does not hold what it should. */
  | { readonly code: 'failed'; readonly reason: string };

/** Everything that belongs to the teacher on this device. */
export interface AllWork extends StoredWork {
  readonly settings?: unknown;
}

export interface MadeBackup {
  readonly file: SavedFile;
  /** What the store is told once the file is saved. */
  readonly backup: Backup;
}

const make = async ({ unreadable, drafts, ...work }: AllWork, date: string): Promise<MadeBackup | { readonly fault: BackupFault }> => {
  const text = await backupText({ ...work, date, unreadable: unreadable.map(({ stored }) => stored), drafts: [...drafts.drafts, ...drafts.unreadable] });
  const content = new Blob([text], { type: 'application/yaml' });
  if (content.size > LARGEST_FILE) return { fault: { code: 'too-large' } };
  const reason = await wrongInBackup(text);
  if (reason !== undefined) return { fault: { code: 'failed', reason } };
  return { file: { name: `asanakit-backup-${date}.asanakit.yaml`, content }, backup: backupOf(date, work.objects) };
};

export const makeBackup = async (work: AllWork, now: Date): Promise<MadeBackup | { readonly fault: BackupFault }> => {
  try {
    return await make(work, dayOf(now));
  } catch (error) {
    // Whatever it is, somebody relies on the file and has to know that there is none.
    console.error('asanakit Studio: no backup was made.', error);
    return { fault: { code: 'failed', reason: String(error) } };
  }
};
