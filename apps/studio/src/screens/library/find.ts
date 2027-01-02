/** Which asanas the page shows: all of a shelf, or what a search finds in it. */
import { LIBRARY_FAMILIES, libraryPoses } from '../../engine/library.js';
import { listBundled, type ListedAsana } from '../../engine/pick-list.js';
import { isTyped, search } from '../../engine/search.js';
import type { FigureView } from '../../engine/render.js';
import { lastChangedFirst } from '../../store/record.js';
import type { Owned } from '../../ui/owner-words.js';
import { passes, passesOwn, YOURS, type Filters } from './filters.js';
import type { OwnAsana } from './own-asanas.js';

/** One asana as the page shows it. */
export interface Shown {
  readonly id: string;
  readonly origin: Owned['origin'];
  readonly view: FigureView;
}

export interface Found {
  /** Those of the teacher first. */
  readonly asanas: readonly Shown[];
  /** To offer when nothing has the name. */
  readonly near: readonly Shown[];
  /** The filters let nothing through of what was found, so it is from all asanas. */
  readonly isBeyond: boolean;
}

const LIBRARY = libraryPoses().map(listBundled);

const shown = (one: OwnAsana | ListedAsana): Shown => ('asana' in one
  ? { id: one.id, origin: 'library', view: one.asana }
  : { id: one.object.id, origin: one.object.origin, view: { pose: one.pose, hash: one.object.hash } });

/** Everything on a shelf. Own asanas have a shelf of their own, and stand on no other. */
const shelfOf = (own: readonly OwnAsana[], chosen: Filters): readonly Shown[] => (chosen.shelf === YOURS
  ? own.toSorted((one, other) => lastChangedFirst(one.object, other.object))
  : LIBRARY.filter(({ asana }) => passes(chosen, asana.pose))).map(shown);

/** An asana can be near by two of its names. */
const onlyOnce = (asanas: readonly Shown[]): readonly Shown[] => asanas.filter(({ id }, index) => asanas.findIndex((one) => one.id === id) === index);

/** The filters come after the search: before it, they would make a slip of what the library has as it was typed. Where they hide every find, all of them are shown. */
export const findAsanas = (query: string, own: readonly OwnAsana[], chosen: Filters): Found => {
  if (!isTyped(query)) return { asanas: shelfOf(own, chosen), near: [], isBeyond: false };
  const found = search<OwnAsana, ListedAsana>(query, { own, library: LIBRARY });
  const all = [...found.own, ...found.library];
  const passing = [...found.own.filter(({ pose }) => passesOwn(chosen, pose)), ...found.library.filter(({ asana }) => passes(chosen, asana.pose))];
  const isBeyond = passing.length === 0 && all.length > 0;
  return { asanas: (isBeyond ? all : passing).map(shown), near: onlyOnce(found.closest.map(({ pose }) => shown(pose))), isBeyond };
};

export interface Shelf {
  readonly family: string;
  readonly asanas: readonly Shown[];
}

/** In the order of the chips. */
export const byFamily = (asanas: readonly Shown[]): readonly Shelf[] =>
  LIBRARY_FAMILIES.map((family) => ({ family, asanas: asanas.filter(({ view }) => view.pose.family === family) })).filter((one) => one.asanas.length > 0);
