import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { findWork, listWork } from '../../engine/listed-work.js';
import type { SaveSheet } from '../../remix/save-list.js';
import { SearchField } from '../../ui/search-field.js';
import { SaveRows } from './save-rows.js';
import type { UsedTicks } from './use-ticks.js';
import { twinWords } from './words.js';

/** From so many sheets on somebody rather types than looks. */
const MANY = 8;

const found = (query: string, sheets: readonly SaveSheet[]): readonly SaveSheet[] =>
  (query.trim() === '' ? sheets : findWork(query, sheets.map((sheet) => listWork({ ...sheet.source, sheet }))).map(({ object }) => object.sheet));

/** The own sheets, with a search when there are many. What a search hides keeps its tick. */
export const SheetList = ({ sheets, ticks, toggle }: { readonly sheets: readonly SaveSheet[] } & Pick<UsedTicks, 'ticks' | 'toggle'>): JSX.Element => {
  const [query, setQuery] = useState('');
  const shown = found(query, sheets);
  return (
    <>
      {sheets.length >= MANY && <SearchField label="Search your sheets" value={query} onInput={setQuery} />}
      <p class="save-nothing" role="status">{shown.length === 0 && query.trim() !== '' ? `Nothing called '${query.trim()}'.` : ''}</p>
      {shown.map((sheet) => <SaveRows key={sheet.id} sheet={sheet} twin={twinWords(sheet, sheets, new Date())} ticks={ticks} onToggle={toggle} />)}
    </>
  );
};
