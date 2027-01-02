import type { JSX } from 'preact';
import { formatRoute } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { useStored } from '../use-stored.js';

const PLACES = [
  { kind: 'pose', tab: 'asanas', words: 'Your asanas' },
  { kind: 'collection', tab: 'collections', words: 'Your collections' },
] as const;

/** Those that have something in them. */
const readPlaces = async (store: ObjectStore): Promise<readonly (typeof PLACES)[number][]> => {
  const { objects } = await store.list();
  return PLACES.filter(({ kind }) => objects.some((one) => one.kind === kind));
};

/** The way to what the teacher made besides sheets, as soon as there is any. */
export const OwnPlaces = (): JSX.Element | null => {
  const { answer } = useStored(readPlaces);
  const places = answer !== undefined && 'value' in answer ? answer.value : [];
  if (places.length === 0) return null;
  return <div class="own-places">{places.map(({ tab, words }) => <a key={tab} class="page-link" href={formatRoute({ page: 'my-work', tab })}>{words}</a>)}</div>;
};
