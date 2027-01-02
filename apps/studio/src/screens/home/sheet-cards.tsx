import type { JSX, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { StyledView } from '../../engine/render.js';
import { allSeries, type Series } from '../../engine/series.js';
import { formatRoute } from '../../router.js';
import { CardName } from '../../ui/card.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Icon } from '../../ui/icon.js';
import { AsanaCard, SheetCard } from '../../ui/object-card.js';
import { useShownSize } from '../../ui/use-shown-size.js';
import type { Work } from '../my-work/cover.js';
import { countWords, dayWords } from '../words.js';
import type { ListedDraft } from './load-home.js';

const OPEN = <Icon name="forward" />;

const factsOf = (steps: number): string => (steps === 0 ? 'No asanas yet' : countWords(steps, 'asana'));

const NONE: readonly StyledView[] = [];

/** The figures of an own sheet are looked for when its card comes near the screen, because the Library comes along with them. */
const useSample = ({ object: { text, bases }, steps }: Work, place: RefObject<HTMLSpanElement>): readonly StyledView[] | undefined => {
  const isNear = useShownSize(place) !== undefined;
  const [sample, setSample] = useState(NONE);
  useEffect(() => {
    if (!isNear) return undefined;
    let isWanted = true;
    import('../../engine/sheet-cover.js').then(({ sheetSample }) => sheetSample({ text, ...(bases === undefined ? {} : { bases }) })).then(
      (found) => { if (isWanted) setSample(found); },
      (reason: unknown) => console.error('asanakit Studio: no figures for a sheet.', reason),
    );
    return (): void => { isWanted = false; };
  }, [text, isNear]);
  return steps === 0 ? undefined : sample;
};

interface OwnSheetProps {
  readonly work: Work;
  readonly look?: 'plain' | 'start';
}

const ownFacts = ({ object: { origin }, steps = 0 }: Work): string => `${factsOf(steps)}${origin === 'received' ? ', shared with you' : ''}`;

export const OwnSheet = ({ work, look = 'plain' }: OwnSheetProps): JSX.Element => {
  const place = useRef<HTMLSpanElement>(null);
  const figures = useSample(work, place);
  const name = <CardName href={formatRoute({ page: 'sheet', id: work.object.id })}>{work.name}</CardName>;
  return <SheetCard look={look} figures={figures} figuresPlace={place} name={name} facts={ownFacts(work)} end={look === 'start' && OPEN} />;
};

interface PickedSheetProps {
  readonly work: Work;
  readonly isPicked: boolean;
  readonly onPick: () => void;
}

/** The same card while the teacher selects. */
export const PickedSheet = ({ work, isPicked, onPick }: PickedSheetProps): JSX.Element => {
  const place = useRef<HTMLSpanElement>(null);
  const figures = useSample(work, place);
  const name = <Checkbox label={work.name} note={ownFacts(work)} checked={isPicked} onToggle={onPick} />;
  return <SheetCard look={isPicked ? 'chosen' : 'plain'} figures={figures} figuresPlace={place} name={name} />;
};

export const SeriesCard = ({ series: { id, name, sample, steps }, look = 'plain' }: { readonly series: Series; readonly look?: 'plain' | 'start' }): JSX.Element => (
  <SheetCard look={look} figures={sample} name={<CardName href={formatRoute({ page: 'sheet', id })}>{name}</CardName>} facts={factsOf(steps)} end={look === 'start' && OPEN} />
);

/** Every series that comes with the Studio, in the order of `allSeries`. */
export const SeriesCards = ({ without }: { readonly without: Series | undefined }): JSX.Element => (
  <ul class="cards">{allSeries().filter((series) => series !== without).map((series) => <li key={series.id}><SeriesCard series={series} /></li>)}</ul>
);

/** An asana that was begun, and goes on where that was. */
export const DraftCard = ({ draft: { name, href, view, changedAt }, look = 'plain' }: { readonly draft: ListedDraft; readonly look?: 'plain' | 'start' }): JSX.Element => (
  <AsanaCard look={look} view={view} name={<CardName href={href}>{name}</CardName>} facts={look === 'start' ? 'Not finished' : `Changed ${dayWords(changedAt, new Date())}`} end={OPEN} />
);
