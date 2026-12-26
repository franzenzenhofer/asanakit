import type { JSX } from 'preact';
import { itemCounts } from '../../engine/collection-edits.js';
import { formatRoute, type KnownRoute } from '../../router.js';
import type { StoredObject } from '../../store/record.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Icon } from '../../ui/icon.js';
import { ObjectRow } from '../../ui/object-row.js';
import { holdsWords } from '../collection/words.js';
import { viewOf } from '../object-route.js';
import { dayWords } from '../words.js';
import { CoverFigure, coverWords, useCover, type Work } from './cover.js';

interface WorkRowProps {
  readonly work: Work;
  /** While the teacher selects: whether this one is chosen. Otherwise the row opens the object. */
  readonly picked: boolean | undefined;
  readonly onPick: () => void;
}

/** Undefined for a collection, whose own page says where it comes from. */
const originOf = ({ kind, id }: StoredObject): KnownRoute | undefined => {
  if (kind === 'collection') return undefined;
  return { page: kind === 'pose' ? 'asana-origin' : 'sheet-origin', id };
};

/** The first change of a received object makes a copy, so a received one is always as it came. */
const stateWords = ({ origin, changedAt }: StoredObject): string =>
  (origin === 'received' ? 'Received, unchanged' : `Changed ${dayWords(changedAt, new Date())}`);

export const WorkRow = ({ work, picked, onPick }: WorkRowProps): JSX.Element => {
  const { object, name, from, items } = work;
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  const isPicking = picked !== undefined;
  const origin = isPicking ? undefined : originOf(object);
  return (
    <ObjectRow
      cover={<CoverFigure work={work} cover={cover} />}
      coverPlace={coverPlace}
      name={isPicking ? <Checkbox label={name} checked={picked} onToggle={onPick} /> : <a class="object-name" href={formatRoute(viewOf(object))}>{name}</a>}
      end={!isPicking && <Icon name="forward" />}
    >
      {items !== undefined && <p>{holdsWords(itemCounts({ items }))}</p>}
      <p>{stateWords(object)}</p>
      {missing !== undefined && <p>{missing}</p>}
      {from !== undefined && (origin === undefined ? <p>From {from}</p> : <a class="object-from" href={formatRoute(origin)}>From {from}</a>)}
    </ObjectRow>
  );
};
