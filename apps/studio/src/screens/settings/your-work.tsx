import type { JSX } from 'preact';
import { formatRoute, pageOf } from '../../router.js';
import type { BackupState } from '../../store/backup-age.js';
import type { ObjectStore } from '../../store/objects.js';
import { Section } from '../../ui/section.js';
import { BackupLine } from '../my-work/backup-line.js';
import { backupOf } from '../my-work/backup-state.js';
import { useStored } from '../use-stored.js';

const readBackup = async (store: ObjectStore): Promise<BackupState | undefined> => backupOf(await store.work());

const PAGES = ['import', 'deleted'] as const;

/** What keeps the work of the teacher: the backup, the way back in, and what was deleted. */
export const YourWork = (): JSX.Element => {
  const { answer } = useStored(readBackup);
  const backup = answer !== undefined && 'value' in answer ? answer.value : undefined;
  return (
    <Section title="Your work">
      {backup !== undefined && <BackupLine state={backup} />}
      {PAGES.map((page) => <div key={page}><a class="page-link" href={formatRoute({ page })}>{pageOf({ page }).title}</a></div>)}
    </Section>
  );
};
