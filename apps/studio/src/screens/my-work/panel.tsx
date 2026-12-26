import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { findWork } from '../../engine/listed-work.js';
import { search } from '../../engine/search.js';
import { formatRoute } from '../../router.js';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { CloseNames } from '../../ui/close-names.js';
import { countWords } from '../words.js';
import type { Work } from './cover.js';
import { WorkList } from './work-list.js';

export type Tab = 'sheets' | 'asanas' | 'collections';

/** What the teacher looks at in My work. It outlives the screen, so whoever comes back from an object finds it as it was. */
export const shownTab = signal<Tab>('sheets');
export const query = signal('');

type ListTab = Exclude<Tab, 'collections'>;

const WORDS = { sheets: 'sheet', asanas: 'asana' } as const satisfies Record<ListTab, string>;

/** By tab, the last one that was changed first. */
export type Works = { readonly [Name in ListTab]: readonly Work[] };

const OTHER = { sheets: 'asanas', asanas: 'sheets' } as const satisfies Record<ListTab, ListTab>;

/** One search looks through all tabs, so it says when it has found something in the other one. */
const NothingFound = ({ works, tab }: { readonly works: Works; readonly tab: ListTab }): JSX.Element => {
  const other = OTHER[tab];
  const elsewhere = findWork(query.value, works[other]).length;
  const { closest } = search(query.value, { own: [...works.sheets, ...works.asanas], library: [] });
  return (
    <div role="status">
      <p>{works[tab].length > 0 || elsewhere === 0 ? `Nothing called '${query.value.trim()}'${elsewhere > 0 ? ` among your ${tab}` : ''}.` : `You have no ${tab} yet.`}</p>
      {elsewhere > 0 && <Button onClick={() => { shownTab.value = other; }}>Show {countWords(elsewhere, WORDS[other])}</Button>}
      <CloseNames names={closest} onChoose={(name) => { query.value = name; }} />
      <Button kind="quiet" onClick={() => { query.value = ''; }}>Clear search</Button>
    </div>
  );
};

const NothingYet = ({ tab }: { readonly tab: Tab }): JSX.Element => {
  if (tab === 'collections') return <p>You have no collections yet. A collection keeps sheets and asanas together, such as those of one course.</p>;
  if (tab === 'sheets') return <p>You have no sheets yet. Make a new one, or <a href={formatRoute({ page: 'library' })}>open one in the Library</a> and make it your own.</p>;
  return <p>You have no asanas of your own yet. <a href={formatRoute({ page: 'library' })}>Open one in the Library</a> and make it your own.</p>;
};

/** What the chosen tab shows. */
export const Panel = ({ works, onDelete }: { readonly works: Works; readonly onDelete: (objects: readonly StoredObject[]) => void }): JSX.Element => {
  const tab = shownTab.value;
  if (tab === 'collections') return <NothingYet tab={tab} />;
  const found = findWork(query.value, works[tab]);
  if (found.length > 0) return <WorkList key={tab} works={found} total={works[tab].length} word={WORDS[tab]} onDelete={onDelete} />;
  return query.value.trim() === '' ? <NothingYet tab={tab} /> : <NothingFound works={works} tab={tab} />;
};
