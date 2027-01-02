import type { JSX } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import { listWork } from '../../engine/listed-work.js';
import { formatRoute, goBack, goTo, pageOf, type WorkTab } from '../../router.js';
import { lastBackup } from '../../store/backup.js';
import { backupState, type BackupState } from '../../store/backup-age.js';
import type { ObjectStore } from '../../store/objects.js';
import { lastChangedFirst, type UnreadableObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { SearchField } from '../../ui/search-field.js';
import { Tabs } from '../../ui/tabs.js';
import { Toolbar } from '../../ui/toolbar.js';
import { makeCollection } from '../collection/open-collection.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { BackupLine } from './backup-line.js';
import { makeSheet } from './make-sheet.js';
import { openTab, Panel, query, type Works } from './panel.js';
import { Unreadable } from './unreadable.js';
import { useChanges, type Changes } from './use-changes.js';

interface Shelf {
  readonly works: Works;
  readonly unreadable: readonly UnreadableObject[];
  /** Missing when there is nothing that a backup could hold. Somebody with a draft alone has something to lose too. */
  readonly backup: BackupState | undefined;
}

const readShelf = async (store: ObjectStore): Promise<Shelf> => {
  const { objects, unreadable, drafts } = await store.work();
  const isNothing = [objects, unreadable, drafts.drafts, drafts.unreadable].every(({ length }) => length === 0);
  const works = objects.toSorted(lastChangedFirst).map((object) => listWork(object));
  const of = (kind: DocumentKind): Works['sheets'] => works.filter(({ object }) => object.kind === kind);
  return {
    works: { sheets: of('sheet'), asanas: of('pose'), collections: of('collection') },
    unreadable,
    backup: isNothing ? undefined : backupState(objects, await lastBackup(), new Date()),
  };
};

const TABS = [{ value: 'sheets', label: 'Sheets' }, { value: 'asanas', label: 'Asanas' }, { value: 'collections', label: 'Collections' }] as const;

interface ListsProps {
  readonly shelf: Shelf;
  readonly changes: Changes;
  readonly tab: WorkTab;
}

const Lists = ({ shelf: { works, unreadable }, changes, tab }: ListsProps): JSX.Element => (
  <>
    <Unreadable objects={unreadable} onDelete={changes.remove} />
    <Tabs label="What you made or kept" tabs={TABS} chosen={tab} onChoose={openTab}>
      <Panel tab={tab} works={works} unreadable={unreadable} onDelete={changes.remove} onNewCollection={() => changes.run(makeCollection)} />
    </Tabs>
  </>
);

const isBare = ({ works }: Shelf): boolean => works.sheets.length + works.asanas.length + works.collections.length === 0;

/** Everything the teacher made or kept on this device. */
export const MyWork = ({ tab }: { readonly tab: WorkTab }): JSX.Element => {
  const { answer, retry } = useStored(readShelf);
  const changes = useChanges();
  const shelf = answer && 'value' in answer ? answer.value : undefined;
  return (
    <>
      <Toolbar onBack={() => goBack({ page: 'home' })} />
      <h1 tabIndex={-1}>{pageOf({ page: 'my-work', tab }).title}</h1>
      <div class="my-work">
        <Button kind="primary" onClick={() => changes.run(makeSheet)}>New sheet</Button>
        <Button onClick={() => goTo({ page: 'import' })}>Import</Button>
        {shelf !== undefined && !isBare(shelf) && <SearchField label="Search my work" value={query.value} onInput={(text) => { query.value = text; }} />}
        {shelf?.backup !== undefined && <BackupLine state={shelf.backup} />}
        <MessagePlace message={changes.message} onDismiss={changes.dismiss} />
        {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
        {shelf !== undefined && <Lists shelf={shelf} changes={changes} tab={tab} />}
        <div><a class="page-link" href={formatRoute({ page: 'deleted' })}>Recently deleted</a></div>
      </div>
    </>
  );
};
