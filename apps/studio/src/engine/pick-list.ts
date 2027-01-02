/** The asanas that somebody can pick for a sheet, and what a search finds them by. */
import type { CloseName, SearchablePose } from '@franzenzenhofer/asanakit-engine';
import type { HashedPose } from './library.js';
import { search, type Shelves } from './search.js';
import { bundledAsana, ownAsana, type PickableAsana } from './sheet-edits.js';
import type { Source } from './work.js';

export type { Shelves };

export interface ListedAsana extends SearchablePose {
  readonly asana: PickableAsana;
}

export interface Picks {
  /** Best first, and those of the teacher before those of the Library. */
  readonly picks: readonly PickableAsana[];
  /** Names to offer when nothing is found. */
  readonly closest: readonly CloseName<ListedAsana>[];
}

const listed = (asana: PickableAsana, id: string): ListedAsana => {
  const { name, sanskrit, translation, aliases, family, tags } = asana.pose;
  return { asana, id, name, sanskrit, translation, aliases, family, tags };
};

export const listBundled = (pose: HashedPose): ListedAsana => listed(bundledAsana(pose), pose.pose.id);

/** Without its id: nobody types the random letters at its end, and three of them are easily part of a word. */
export const listOwn = (object: Source & Pick<HashedPose, 'hash'>): ListedAsana => listed(ownAsana(object), '');

export const findPicks = (query: string, shelves: Shelves<ListedAsana, ListedAsana>): Picks => {
  const { own, library, closest } = search(query, shelves);
  return { picks: [...own, ...library].map(({ asana }) => asana), closest };
};
