import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { listWork } from '../../engine/listed-work.js';
import { newSheet } from '../../remix/new-sheet.js';
import { formatRoute, goTo, pageOf, type WorkTab } from '../../router.js';
import { lastBackup } from '../../store/backup.js';
import { backupState, type BackupState } from '../../store/backup-age.js';
import type { ObjectStore } from '../../store/objects.js';
import { lastChangedFirst, type UnreadableObject } from '../../store/record.js';
import { currentSettings } from '../../store/settings.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { SearchField } from '../../ui/search-field.js';
import { Tabs } from '../../ui/tabs.js';
import { makeCollection } from '../collection/open-collection.js';
import { useStored } from '../use-stored.js';
import { faultWords, unreadableWords } from '../words.js';
import { BackupLine } from './backup-line.js';
import { openingTab } from './opening-tab.js';
import { openTab, Panel, query, type Works } from './panel.js';
import { StartingPoints } from './starting-points.js';
import { useChanges, type Changes } from './use-changes.js';

interface Shelf {
  readonly works: Works;
  readonly opensOn: WorkTab;
  readonly unreadable: readonly UnreadableObject[];
  /** Missing when there is nothing that a backup could hold. Somebody with a draft alone has something to lose too. */
  readonly backup: BackupState | undefined;
}

const readShelf = async (store: ObjectStore): Promise<Shelf> => {
  const { objects, unreadable, drafts } = await store.work();
  const isNothing = [objects, unreadable, drafts.drafts, drafts.unreadable].every(({ length }) => length === 0);
  const sorted = objects.toSorted(lastChangedFirst);
  const works = sorted.map((object) => listWork(object));
  const of = (kind: DocumentKind): Works['sheets'] => works.filter(({ object }) => object.kind === kind);
  return {
    works: { sheets: of('sheet'), asanas: of('pose'), collections: of('collection') },
    opensOn: openingTab(sorted),
    unreadable,
    backup: isNothing ? undefined : backupState(objects, await lastBackup(), new Date()),
  };
};

const TABS = [{ value: 'sheets', label: 'Sheets' }, { value: 'asanas', label: 'Asanas' }, { value: 'collections', label: 'Collections' }] as const;

const makeSheet = async (store: ObjectStore): Promise<void> => {
  const { text, document } = newSheet(await currentSettings());
  await store.change([{ do: 'add', text, origin: 'made-here' }]);
  goTo({ page: 'sheet-builder', id: document.id });
};

interface ListsProps {
  readonly shelf: Shelf;
  readonly changes: Changes;
  /** The one that somebody chose. */
  readonly chosen: WorkTab | undefined;
}

/** Where it opened it stays, whatever is changed or deleted meanwhile, until somebody chooses. */
const useTab = (chosen: WorkTab | undefined, opensOn: WorkTab): WorkTab => {
  const opened = useRef<WorkTab>();
  const tab = chosen ?? opened.current ?? opensOn;
  opened.current = chosen === undefined ? tab : undefined;
  return tab;
};

const Lists = ({ shelf: { works, opensOn, unreadable }, changes, chosen }: ListsProps): JSX.Element => {
  const tab = useTab(chosen, opensOn);
  return (
    <>
      {unreadable.map((object) => (
        <MessagePlace
          key={`${object.kind} ${object.id}`}
          message={{ text: unreadableWords(object), tone: 'error', actions: [{ label: 'Delete', run: () => changes.remove([object]) }] }}
        />
      ))}
      <Tabs label="What you made or kept" tabs={TABS} chosen={tab} onChoose={openTab}>
        <Panel tab={tab} works={works} unreadable={unreadable} onDelete={changes.remove} onNewCollection={() => changes.run(makeCollection)} />
      </Tabs>
    </>
  );
};

const isBare = ({ works, unreadable }: Shelf): boolean => works.sheets.length + works.asanas.length + works.collections.length + unreadable.length === 0;

/** Everything the teacher made or kept on this device. */
export const MyWork = ({ tab }: { readonly tab: WorkTab | undefined }): JSX.Element => {
  const { answer, retry } = useStored(readShelf);
  const changes = useChanges();
  const shelf = answer && 'value' in answer ? answer.value : undefined;
  const isEmpty = shelf !== undefined && isBare(shelf);
  const make = (): void => changes.run(makeSheet);
  return (
    <>
      <header class="title-row">
        <h1 tabIndex={-1}>{pageOf({ page: 'my-work' }).title}</h1>
        <a href={formatRoute({ page: 'settings' })}>Settings</a>
      </header>
      <div class="my-work">
        <Button kind="primary" onClick={make}>New sheet</Button>
        <Button onClick={() => goTo({ page: 'import' })}>Import</Button>
        {!isEmpty && <SearchField label="Search my work" value={query.value} onInput={(text) => { query.value = text; }} />}
        {shelf?.backup !== undefined && <BackupLine state={shelf.backup} />}
        <MessagePlace message={changes.message} onDismiss={changes.dismiss} />
        {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
        {shelf !== undefined && (isEmpty ? <StartingPoints onNewSheet={make} /> : <Lists shelf={shelf} changes={changes} chosen={tab} />)}
        <div><a class="page-link" href={formatRoute({ page: 'deleted' })}>Recently deleted</a></div>
      </div>
    </>
  );
};
