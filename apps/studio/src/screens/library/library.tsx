import type { ComponentChildren, JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { libraryPoses } from '../../engine/library.js';
import { isTyped } from '../../engine/search.js';
import { pageOf } from '../../router.js';
import { Chips } from '../../ui/chips.js';
import { createQuery } from '../../ui/late-query.js';
import { MessagePlace } from '../../ui/message.js';
import { SearchField } from '../../ui/search-field.js';
import { useWide } from '../../ui/use-wide.js';
import { NewSheet } from '../my-work/new-sheet.js';
import { useChanges } from '../my-work/use-changes.js';
import { countWords } from '../words.js';
import { useSelecting } from '../work/use-selecting.js';
import { filters, LEVELS, NO_FILTERS, SHELVES, YOURS, type Filters } from './filters.js';
import { findAsanas, type Found } from './find.js';
import { useOwnAsanas } from './own-asanas.js';
import { OwnShelf, SelectAsanas } from './own-shelf.js';
import { LibraryShelf, Results } from './results.js';
import { damagedWords, filterWords } from './words.js';

const asanaQuery = createQuery();

/** On its own, because it alone changes with every letter; the asanas follow a moment later. */
const Search = (): JSX.Element =>
  <SearchField label={`Search ${countWords(libraryPoses().length, 'asana')}`} hint="Search" value={asanaQuery.typed.value} onInput={asanaQuery.ask} />;

const choose = (chosen: Partial<Filters>): void => { filters.value = { ...filters.value, ...chosen }; };

/** The families, and below them the levels. Nobody asks for the level of an own asana. */
const Filter = ({ shelf, level }: Filters): JSX.Element => (
  <div class="asana-filters">
    <Chips label="Family" chips={SHELVES} chosen={shelf} onChoose={(value) => choose({ shelf: value })} />
    {shelf !== YOURS && <Chips label="Level" chips={LEVELS} chosen={level} onChoose={(value) => choose({ level: value })} />}
  </div>
);

/** Why something of the teacher may be missing. */
const OwnTrouble = ({ damaged, isClosed, retry }: Pick<ReturnType<typeof useOwnAsanas>, 'damaged' | 'isClosed' | 'retry'>): JSX.Element => (
  <>
    {isClosed && <MessagePlace message={{ text: 'Your own asanas cannot be opened, so only the Library is here.', tone: 'error', actions: [{ label: 'Try again', run: retry }] }} />}
    {damaged > 0 && <MessagePlace message={{ text: damagedWords(damaged), tone: 'error', actions: [] }} />}
  </>
);

const Page = ({ children }: { readonly children: ComponentChildren }): JSX.Element => {
  const isWide = useWide();
  return (
    <div class="asanas">
      <h1 class="visually-hidden" tabIndex={-1}>{pageOf({ page: 'asanas' }).title}</h1>
      <Search />
      {children}
      {isWide && <NewSheet />}
    </div>
  );
};

const statusOf = ({ asanas, isBeyond }: Found, chosen: Filters): string => {
  const where = isBeyond ? undefined : filterWords(chosen);
  return `${asanas.length === 0 ? 'No asana' : countWords(asanas.length, 'asana')}${where === undefined ? '' : ` in ${where}`}`;
};

interface AsanasProps {
  readonly found: Found;
  readonly own: ReturnType<typeof useOwnAsanas>;
  readonly onSelect: () => void;
}

/** Every asana, to look through by family and level, or to find by its name. */
const Asanas = ({ found, own, onSelect }: AsanasProps): JSX.Element => {
  const chosen = filters.value;
  const isSearched = isTyped(asanaQuery.asked.value);
  const isOwnShelf = !isSearched && chosen.shelf === YOURS;
  const place = useRef<HTMLDivElement>(null);
  /** The pressed button goes away, and the focus must not fall to the top of the page. */
  const clear = (): void => {
    place.current?.focus({ preventScroll: true });
    filters.value = NO_FILTERS;
  };
  const Shelf = isSearched ? Results : LibraryShelf;
  return (
    <Page>
      {!isSearched && <Filter {...chosen} />}
      {(isSearched || isOwnShelf) && <OwnTrouble {...own} />}
      <p class="visually-hidden" role="status">{statusOf(found, chosen)}</p>
      <div ref={place} class="asana-place" tabIndex={-1}>
        {isOwnShelf ? <OwnShelf asanas={found.asanas} isKnown={own.isKnown} onSelect={onSelect} /> : <Shelf found={found} chosen={chosen} onClear={clear} />}
      </div>
    </Page>
  );
};

/** The place Asanas, and the own ones with a tick each while some are to be deleted. */
export const Library = (): JSX.Element => {
  const own = useOwnAsanas();
  const changes = useChanges();
  const { isSelecting, select, leave } = useSelecting(own.asanas.length);
  const [query, chosen] = [asanaQuery.asked.value, filters.value];
  const found = useMemo(() => findAsanas(query, own.asanas, chosen), [query, own.asanas, chosen]);
  return (
    <>
      {isSelecting
        ? <SelectAsanas asanas={own.asanas} changes={changes} onClose={leave} />
        : <Asanas found={found} own={own} onSelect={select} />}
      <div class="toast-place"><MessagePlace message={changes.message} onDismiss={changes.dismiss} /></div>
    </>
  );
};
