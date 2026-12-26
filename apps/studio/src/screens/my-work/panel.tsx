import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { findWork } from '../../engine/listed-work.js';
import { search } from '../../engine/search.js';
import { formatRoute } from '../../router.js';
import type { StoredObject, UnreadableObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { CloseNames } from '../../ui/close-names.js';
import { countWords } from '../words.js';
import type { Work } from './cover.js';
import { WorkList } from './work-list.js';

export type Tab = 'sheets' | 'asanas' | 'collections';

/** What the teacher looks at in My work. It outlives the screen, so whoever comes back from an object finds it as it was. */
export const shownTab = signal<Tab>('sheets');
export const query = signal('');

const WORDS = { sheets: 'sheet', asanas: 'asana', collections: 'collection' } as const satisfies Record<Tab, string>;

/** By tab, the last one that was changed first. */
export type Works = { readonly [Name in Tab]: readonly Work[] };

interface ListsProps {
  readonly works: Works;
  /** What nobody can read, of every kind. */
  readonly unreadable: readonly UnreadableObject[];
}

const KINDS = { sheets: 'sheet', asanas: 'pose', collections: 'collection' } as const satisfies Record<Tab, string>;

const TAB_NAMES = ['sheets', 'asanas', 'collections'] as const satisfies readonly Tab[];

/** What is said of a tab without anything to show. What nobody can read is there all the same, and stands above the tabs. */
const noneWords = (tab: Tab, unreadable: readonly UnreadableObject[]): string => {
  if (unreadable.some(({ kind }) => kind === KINDS[tab])) return `You have no ${tab} that Studio can read.`;
  return tab === 'asanas' ? 'You have no asanas of your own yet.' : `You have no ${tab} yet.`;
};

/** One search looks through all tabs, so it says when it has found something in another one. */
const NothingFound = ({ works, unreadable, tab }: ListsProps & { readonly tab: Tab }): JSX.Element => {
  const elsewhere = TAB_NAMES.map((name) => ({ name, count: findWork(query.value, works[name]).length })).filter(({ count }) => count > 0);
  const isElsewhere = elsewhere.length > 0;
  const { closest } = search(query.value, { own: TAB_NAMES.flatMap((name) => works[name]), library: [] });
  return (
    <div role="status">
      <p>{works[tab].length > 0 || !isElsewhere ? `Nothing called '${query.value.trim()}'${isElsewhere ? ` among your ${tab}` : ''}.` : noneWords(tab, unreadable)}</p>
      {elsewhere.map(({ name, count }) => <Button key={name} onClick={() => { shownTab.value = name; }}>Show {countWords(count, WORDS[name])}</Button>)}
      <CloseNames names={closest} onChoose={(name) => { query.value = name; }} />
      <Button kind="quiet" onClick={() => { query.value = ''; }}>Clear search</Button>
    </div>
  );
};

const NothingYet = ({ tab, none }: { readonly tab: Tab; readonly none: string }): JSX.Element => {
  if (tab === 'collections') return <p>{none} A collection keeps sheets and asanas together, such as those of one course.</p>;
  if (tab === 'sheets') return <p>{none} Make a new one, or <a href={formatRoute({ page: 'library' })}>open one in the Library</a> and make it your own.</p>;
  return <p>{none} <a href={formatRoute({ page: 'library' })}>Open one in the Library</a> and make it your own.</p>;
};

interface PanelProps extends ListsProps {
  readonly onDelete: (objects: readonly StoredObject[]) => void;
  readonly onNewCollection: () => void;
}

const Found = ({ works, unreadable, onDelete }: Omit<PanelProps, 'onNewCollection'>): JSX.Element => {
  const tab = shownTab.value;
  const found = findWork(query.value, works[tab]);
  if (found.length > 0) return <WorkList key={tab} works={found} total={works[tab].length} word={WORDS[tab]} onDelete={onDelete} />;
  return query.value.trim() === '' ? <NothingYet tab={tab} none={noneWords(tab, unreadable)} /> : <NothingFound works={works} unreadable={unreadable} tab={tab} />;
};

/** What the chosen tab shows. */
export const Panel = ({ onNewCollection, ...lists }: PanelProps): JSX.Element => (
  <>
    {shownTab.value === 'collections' && <div class="new-collection"><Button onClick={onNewCollection}>New collection</Button></div>}
    <Found {...lists} />
  </>
);
