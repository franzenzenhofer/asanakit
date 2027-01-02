import { lastBackup } from '../../store/backup.js';
import { backupState, type BackupState } from '../../store/backup-age.js';
import type { ObjectStore } from '../../store/objects.js';

/** Missing when there is nothing that a backup could hold. Somebody with a draft alone has something to lose too. */
export const backupOf = async ({ objects, unreadable, drafts }: Awaited<ReturnType<ObjectStore['work']>>): Promise<BackupState | undefined> => {
  const isNothing = [objects, unreadable, drafts.drafts, drafts.unreadable].every(({ length }) => length === 0);
  return isNothing ? undefined : backupState(objects, await lastBackup(), new Date());
};
