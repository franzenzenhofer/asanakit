import type { JSX } from 'preact';
import type { BackupState } from '../../store/backup-age.js';
import { isInTab } from '../../store/first-object.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { backupAgeWords, TAB_WARNING } from './backup-words.js';
import { useBackup } from './use-backup.js';

/** How old the last backup is, and the way to a new one. When one is due the line stands out. */
export const BackupLine = ({ state }: { readonly state: BackupState }): JSX.Element => {
  // Whoever has a backup can get everything back, so from then on its age counts, as everywhere.
  const isWarning = state.days === undefined && isInTab();
  const { isBusy, message, dismiss, backUp } = useBackup();
  return (
    <section class="backup" aria-label="Backup">
      <div class="backup-line" data-due={isWarning || state.isDue}>
        <p>{isWarning ? TAB_WARNING : backupAgeWords(state)}</p>
        <Button kind="link" onClick={backUp} busy={isBusy} busyLabel="Preparing backup">Back up now</Button>
      </div>
      <MessagePlace message={message} onDismiss={dismiss} />
    </section>
  );
};
