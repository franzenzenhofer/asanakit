import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { findWork } from '../../engine/listed-work.js';
import { Button } from '../../ui/button.js';
import { SearchField } from '../../ui/search-field.js';
import { Section } from '../../ui/section.js';
import type { Work } from '../my-work/cover.js';
import { OwnSheet } from './sheet-cards.js';

/** So many sheets are found faster by a letter or two than by looking. */
const SEARCHED_FROM = 8;

/** From so many on there is something to choose between. */
const SELECTED_FROM = 2;

interface OwnSheetsProps {
  /** Without the one that stands in the first card. */
  readonly sheets: readonly Work[];
  /** How many there are with it. */
  readonly total: number;
  readonly onSelect: () => void;
}

export const OwnSheets = ({ sheets, total, onSelect }: OwnSheetsProps): JSX.Element => {
  const [query, setQuery] = useState('');
  const isSearched = total >= SEARCHED_FROM;
  const found = isSearched ? findWork(query, sheets) : sheets;
  return (
    <Section title="Your sheets" aside={total >= SELECTED_FROM && <Button onClick={onSelect}>Select</Button>}>
      {isSearched && <SearchField label="Search your sheets" value={query} onInput={setQuery} />}
      <div role="status">{found.length === 0 && <p>No sheet of this name</p>}</div>
      <ul class="cards">{found.map((work) => <li key={work.object.id}><OwnSheet work={work} /></li>)}</ul>
    </Section>
  );
};
