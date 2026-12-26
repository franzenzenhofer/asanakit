import { closestNames, searchPoses, type CloseName, type SearchablePose } from '@franzenzenhofer/asanakit-engine';

/** Where to look: at asanas, or at sheets, which are found by their names. */
export interface Shelves<Own extends SearchablePose, Bundled extends SearchablePose> {
  /** What the teacher made or kept, as `listWork` gives it. */
  readonly own: readonly Own[];
  readonly library: readonly Bundled[];
}

export interface Findings<Own extends SearchablePose, Bundled extends SearchablePose> extends Shelves<Own, Bundled> {
  /** Names to offer when nothing is found. None when nothing is close either. */
  readonly closest: readonly CloseName<Own | Bundled>[];
}

/** A teacher reads them all at a glance. */
const MOST_NAMES = 3;

/** Whether there is anything to search for. */
export const isTyped = (query: string): boolean => /[\p{L}\p{N}]/u.test(query);

/**
 * What a teacher means, best first on each shelf. The own finds are shown before those of the library.
 *
 * Both shelves are searched at once, because a typing slip counts only when nothing is found as it was typed: "halasana"
 * is no slip for the own Malasana while the library has Halasana. With nothing typed the whole library is there and nothing
 * of the own work, which has its place in My work.
 */
export const search = <Own extends SearchablePose, Bundled extends SearchablePose>(
  query: string,
  { own, library }: Shelves<Own, Bundled>,
): Findings<Own, Bundled> => {
  if (!isTyped(query)) return { own: [], library, closest: [] };
  const found = new Set<SearchablePose>(searchPoses<Own | Bundled>(query, [...own, ...library]));
  // The library goes first here: at the same distance its name is offered, and not the names of its copies.
  if (found.size === 0) return { own: [], library: [], closest: closestNames<Own | Bundled>(query, [...library, ...own]).slice(0, MOST_NAMES) };
  const isOwn = new Set<SearchablePose>(own);
  const all = [...found];
  return {
    own: all.filter((asana): asana is Own => isOwn.has(asana)),
    library: all.filter((asana): asana is Bundled => !isOwn.has(asana)),
    closest: [],
  };
};
