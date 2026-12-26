import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { search } from '../../engine/search.js';
import { listedSheets, type ListedSheet } from '../../engine/sheet-sample.js';
import { formatRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Figure } from '../../ui/figure.js';
import { createQuery } from '../../ui/late-query.js';
import { countWords } from '../words.js';
import { NothingFound } from './nothing-found.js';
import { nothingWords } from './words.js';

export const sheetQuery = createQuery();

/** The figures are silent here: the name of the sheet is what counts, and its page says them all. */
const SheetCard = ({ sheet: { id, name, sample, steps } }: { readonly sheet: ListedSheet }): JSX.Element => (
  <li>
    <a class="index-sheet" href={formatRoute({ page: 'sheet', id })}>
      <span class="index-sample" aria-hidden="true">
        {sample.map((view, place) => <Figure key={place} view={view} place="thumb" caption="beside" />)}
      </span>
      <span class="index-name">{name}</span>
      <span>{countWords(steps, 'step')}</span>
    </a>
  </li>
);

/** The ready-made sheets. Those of the teacher are in My work. */
export const SheetIndex = (): JSX.Element => {
  const query = sheetQuery.asked.value;
  const place = useRef<HTMLDivElement>(null);
  const { library, closest } = useMemo(() => search(query, { own: [], library: listedSheets() }), [query]);
  const words = nothingWords(query, {});
  const restart = (text: string): void => {
    place.current?.focus({ preventScroll: true });
    sheetQuery.ask(text);
  };
  return (
    <>
      <p class="visually-hidden" role="status">{library.length === 0 ? words : countWords(library.length, 'sheet')}</p>
      <div ref={place} class="index-place" tabIndex={-1}>
        {library.length === 0 && (
          <NothingFound words={words} names={closest} onChoose={restart}>
            <Button kind="quiet" onClick={() => restart('')}>Clear search</Button>
          </NothingFound>
        )}
        <ul class="index index-sheets">{library.map((sheet) => <SheetCard key={sheet.id} sheet={sheet} />)}</ul>
      </div>
    </>
  );
};
