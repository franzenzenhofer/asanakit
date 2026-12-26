/** Which backup is the last one this device knows of. The file itself is with the teacher. */
import type { Backup } from './backup-age.js';
import { answerOf, inStores } from './db.js';
import { tellNews } from './news.js';

/** There is one record, under this key. */
const LAST = 'last';

const readLast = async (backups: IDBObjectStore): Promise<Backup | undefined> => await answerOf<unknown>(backups.get(LAST)) as Backup | undefined;

export const lastBackup = (): Promise<Backup | undefined> => inStores('readonly', ({ backups }) => readLast(backups));

/** For a backup that was made just now. */
export const noteBackup = async (backup: Backup): Promise<void> => {
  await inStores('readwrite', ({ backups }) => answerOf(backups.put(backup, LAST)));
  tellNews();
};

/**
 * For one that was imported. The teacher has the file, so a device that got everything from it needs no reminder. One that
 * is older than the last says nothing new.
 */
export const noteImported = async (backup: Backup): Promise<void> => {
  await inStores('readwrite', async ({ backups }) => {
    const last = await readLast(backups);
    if (last === undefined || last.date < backup.date) await answerOf(backups.put(backup, LAST));
  });
  tellNews();
};
