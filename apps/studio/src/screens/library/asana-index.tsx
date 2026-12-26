import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { LIBRARY_FAMILIES, bundledLibrary, libraryPose } from '../../engine/library.js';
import type { FigureView } from '../../engine/render.js';
import { search, type Findings } from '../../engine/search.js';
import { formatRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { FilterChip } from '../../ui/filter-chip.js';
import { IndexCard } from '../../ui/index-card.js';
import { createQuery } from '../../ui/late-query.js';
import { MessagePlace } from '../../ui/message.js';
import { countWords } from '../words.js';
import { familyWords, filters, LEVELS, passes, type Filters } from './filters.js';
import { NothingFound } from './nothing-found.js';
import { useOwnAsanas, type OwnAsana } from './own-asanas.js';
import { damagedWords, nothingWords } from './words.js';

type Pose = FigureView['pose'];

const familyRank = ({ family = '' }: Pose): number => LIBRARY_FAMILIES.indexOf(family);

/** By family as the filter lists them, the easy ones first, so the index begins where a beginner does and not with arm balances. */
const LIBRARY = [...bundledLibrary().poses.values()].sort((one, other) =>
  familyRank(one) - familyRank(other) || (one.difficulty ?? 0) - (other.difficulty ?? 0));

const FAMILIES = LIBRARY_FAMILIES.map((family) => ({ value: family, label: familyWords(family) }));

export const asanaQuery = createQuery();

const FilterRow = (): JSX.Element => {
  const { family, level } = filters.value;
  const choose = (chosen: Filters): void => {
    filters.value = { ...filters.value, ...chosen };
  };
  return (
    <div class="index-filters">
      <FilterChip label="Family" all="All families" choices={FAMILIES} chosen={family} onChoose={(value) => choose({ family: value })} />
      <FilterChip label="Level" all="All levels" choices={LEVELS} chosen={level} onChoose={(value) => choose({ level: value })} />
    </div>
  );
};

interface Found extends Findings<OwnAsana, Pose> {
  /** The search has found something, and the filters let none of it through. */
  readonly isHidden: boolean;
}

/** The filters come after the search: before it, they would make a slip of what the library has as it was typed. */
const find = (query: string, own: readonly OwnAsana[], chosen: Filters): Found => {
  const found = search(query, { own, library: LIBRARY });
  const shown = { own: found.own.filter(({ pose }) => passes(chosen, pose)), library: found.library.filter((pose) => passes(chosen, pose)) };
  const isHidden = found.own.length + found.library.length > 0 && shown.own.length + shown.library.length === 0;
  return { ...shown, closest: found.closest, isHidden };
};

const addressOf = (id: string): string => formatRoute({ page: 'asana', id });

const Cards = ({ own, library }: Found): JSX.Element => (
  <ul class="index">
    {own.map(({ object, pose }) => (
      <IndexCard key={`own ${object.id}`} href={addressOf(object.id)} view={{ pose, hash: object.hash }}><span>Mine</span></IndexCard>
    ))}
    {library.map((pose) => <IndexCard key={pose.id} href={addressOf(pose.id)} view={libraryPose(pose.id) ?? { pose }} />)}
  </ul>
);

/** Why the search may have missed something of the teacher. */
const OwnTrouble = ({ damaged, isClosed, retry }: Pick<ReturnType<typeof useOwnAsanas>, 'damaged' | 'isClosed' | 'retry'>): JSX.Element => (
  <>
    {isClosed && <MessagePlace message={{ text: 'Your own asanas cannot be opened, so only the Library is searched.', tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
    {damaged > 0 && <MessagePlace message={{ text: damagedWords(damaged), tone: 'error', actions: [] }} />}
  </>
);

/** Says what changed without moving the focus. */
const Status = ({ children }: { readonly children: string }): JSX.Element => <p class="visually-hidden" role="status">{children}</p>;

/** Asanas of the library, and before them the own ones that a search finds. */
export const AsanaIndex = (): JSX.Element => {
  const [query, chosen] = [asanaQuery.asked.value, filters.value];
  const { asanas, ...trouble } = useOwnAsanas();
  const found = useMemo(() => find(query, asanas, chosen), [query, asanas, chosen]);
  const place = useRef<HTMLDivElement>(null);
  const count = found.own.length + found.library.length;
  const words = nothingWords(query, found.isHidden ? chosen : {});
  const isSearched = query.trim() !== '';

  /** The pressed button goes away, and the focus must not fall to the top of the page. */
  const restart = (text: string): void => {
    place.current?.focus({ preventScroll: true });
    filters.value = {};
    asanaQuery.ask(text);
  };

  return (
    <>
      <FilterRow />
      {isSearched && <OwnTrouble {...trouble} />}
      <Status>{count === 0 ? words : countWords(count, 'asana')}</Status>
      <div ref={place} class="index-place" tabIndex={-1}>
        {count === 0 && (
          <NothingFound words={words} names={found.closest} onChoose={restart}>
            {found.isHidden && <Button onClick={() => restart(query)}>Clear filters</Button>}
            {isSearched && <Button kind="quiet" onClick={() => restart('')}>Clear search</Button>}
          </NothingFound>
        )}
        <Cards {...found} />
      </div>
    </>
  );
};
