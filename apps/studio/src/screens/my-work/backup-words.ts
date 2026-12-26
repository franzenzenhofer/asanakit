/** What My work says about the backup. */
import { LARGEST_FILE } from '../../engine/received-file.js';
import type { BackupFault } from '../../share/backup.js';
import type { BackupState } from '../../store/backup-age.js';

const agoWords = (days: number): string => {
  if (days === 0) return 'today';
  return days === 1 ? 'yesterday' : `${days} days ago`;
};

const changedWords = (changed: number): string =>
  (changed === 0
    ? 'Make a new one, or see that you still have the file.'
    : `${changed} of your sheets, asanas and collections ${changed === 1 ? 'is' : 'are'} new or changed since.`);

/** The age, and when a new backup is due, why. */
export const backupAgeWords = ({ days, changed, isDue }: BackupState): string => {
  if (days === undefined) return isDue ? 'There is no backup of your work yet, and it is only on this device.' : 'No backup yet';
  const age = `Last backup ${agoWords(days)}`;
  return isDue ? `${age}. ${changedWords(changed)}` : age;
};

/** In a tab on an iPhone or iPad, as long as there is no backup. */
export const TAB_WARNING = 'Safari deletes this work after 7 days in which you use Safari and do not tap anything in Studio. Keep a backup of it.';

interface Done {
  readonly name: string;
  /** How many records are in it that Studio cannot read. */
  readonly unreadable: number;
  /** Whether the device knows of it now. For that it needs a little room. */
  readonly isNoted: boolean;
}

const unreadableWords = (count: number): string =>
  (count === 1 ? '1 entry that Studio cannot read is in it as it is.' : `${count} entries that Studio cannot read are in it as they are.`);

const NOT_NOTED = 'Studio could not note the day of this backup on this device, so My work still shows the one before.';

export const backupDoneWords = ({ name, unreadable, isNoted }: Done): string => [
  `Your backup is the file '${name}' in your downloads. Keep a copy of it away from this device. Import brings everything in it back.`,
  ...(unreadable === 0 ? [] : [unreadableWords(unreadable)]),
  ...(isNoted ? [] : [NOT_NOTED]),
].join(' ');

export const backupFaultWords = (fault: BackupFault): string => {
  if (fault.code === 'failed') return `No backup was made. The reason: ${fault.reason}`;
  return `Your work is larger than ${LARGEST_FILE / 1_000_000} MB, which is the most that Import opens, so no backup was made. Save what matters most as single files, and delete what you no longer need.`;
};
