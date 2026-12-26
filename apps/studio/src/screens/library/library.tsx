import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { bundledLibrary } from '../../engine/library.js';
import { pageOf } from '../../router.js';
import { BrandMark } from '../../ui/brand-mark.js';
import { SearchField } from '../../ui/search-field.js';
import { Tabs } from '../../ui/tabs.js';
import { countWords } from '../words.js';
import { AsanaIndex, asanaQuery } from './asana-index.js';
import { SheetIndex, sheetQuery } from './sheet-index.js';

const TABS = [{ value: 'asanas', label: 'Asanas' }, { value: 'sheets', label: 'Sheets' }] as const;

type Tab = (typeof TABS)[number]['value'];

/** Like the queries and the filters it outlives the screen, so whoever comes back finds the index as it was. */
const shownTab = signal<Tab>('asanas');

/** How far the page was scrolled when a tab was left. */
const scrolled = new Map<Tab, number>();

const openTab = (tab: Tab): void => {
  scrolled.set(shownTab.value, window.scrollY);
  shownTab.value = tab;
};

const Panel = (): JSX.Element => {
  const tab = shownTab.value;
  useLayoutEffect(() => {
    const top = scrolled.get(tab);
    // It counts for the change of the tab alone. Whoever comes back to the page is brought to the place by the shell.
    scrolled.delete(tab);
    if (top !== undefined) window.scrollTo(0, top);
  }, [tab]);
  return tab === 'asanas' ? <AsanaIndex /> : <SheetIndex />;
};

const { poses, sheets } = bundledLibrary();

/** Each tab keeps what was searched in it. */
const SEARCHES = {
  asanas: { query: asanaQuery, label: `Search ${countWords(poses.size, 'asana')}` },
  sheets: { query: sheetQuery, label: `Search ${countWords(sheets.size, 'sheet')}` },
} as const satisfies Record<Tab, unknown>;

/** On its own, because it alone changes with every letter; the index follows a moment later. */
const Search = (): JSX.Element => {
  const { query: { typed, ask }, label } = SEARCHES[shownTab.value];
  return <SearchField label={label} value={typed.value} onInput={ask} />;
};

/** Every bundled asana and sheet, to find one in seconds. */
export const Library = (): JSX.Element => (
  <>
    <header class="title-row">
      <h1 tabIndex={-1}>{pageOf({ page: 'library' }).title}</h1>
      <BrandMark />
    </header>
    <div class="library">
      <Search />
      <Tabs label="What the Library has" tabs={TABS} chosen={shownTab.value} onChoose={openTab}>
        <Panel />
      </Tabs>
    </div>
  </>
);
