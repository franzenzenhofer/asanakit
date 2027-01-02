import { findWork, listWork, type ListedWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import type { Related } from '../../engine/variations.js';
import type { ObjectStore } from '../../store/objects.js';
import { inPortions } from '../../store/portions.js';
import type { StoredObject } from '../../store/record.js';
import { useStored } from '../use-stored.js';

export interface OwnAsana extends ListedWork<StoredObject> {
  readonly pose: FigureView['pose'];
}

interface OwnAsanas {
  readonly asanas: readonly OwnAsana[];
  /** How many cannot be read. */
  readonly damaged: number;
}

/** The first search of a name takes the longest, and a finger would feel it at the first letter. So every name is searched here once. */
const listed = (object: StoredObject): readonly OwnAsana[] => {
  const work = listWork(object);
  findWork('a', [work]);
  return work.pose === undefined ? [] : [{ ...work, pose: work.pose }];
};

/** What was there when the screen was left, so that whoever comes back sees the same asanas at once. */
let last: OwnAsanas | undefined;

const NONE: OwnAsanas = { asanas: [], damaged: 0 };

const readOwnAsanas = async (store: ObjectStore): Promise<OwnAsanas> => {
  const { objects, unreadable } = await store.list();
  const asanas = await inPortions(objects.filter(({ kind }) => kind === 'pose'), listed);
  const own = { asanas: asanas.flat(), damaged: unreadable.filter(({ kind }) => kind === 'pose').length };
  last = own;
  return own;
};

interface Own extends OwnAsanas {
  /** The store has answered, now or when the page was open before. */
  readonly isKnown: boolean;
  /** The store did not answer, so the own asanas are not searched. */
  readonly isClosed: boolean;
  readonly retry: () => void;
}

export const useOwnAsanas = (): Own => {
  const { answer, retry } = useStored(readOwnAsanas);
  const own = answer !== undefined && 'value' in answer ? answer.value : last;
  return { ...(own ?? NONE), isKnown: own !== undefined, isClosed: answer !== undefined && 'fault' in answer, retry };
};

/** For the search of variations among them. */
export const relatedOf = (asanas: readonly OwnAsana[]): readonly Related[] =>
  asanas.map(({ object: { id, hash, origin }, pose, baseId }) => ({ id, baseId, view: { pose, hash }, origin }));
