/** What a sweep has to do: for each part of it, the test files with the asanas or the sheets they look at. */

/** The ids for each test file. */
export type Swept = Readonly<Record<string, readonly string[]>>;

/** So many asanas at most go into one part. A file that fails is computed again with all asanas of that part, so a part is small. */
const MOST_IN_A_PART = 16;

/** Every n-th, so that neighbours of one family, which cost alike, are spread over the parts. */
const spread = <Item>(items: readonly Item[], count: number): Item[][] =>
  Array.from({ length: count }, (_, part) => items.filter((_item, i) => i % count === part));

/** Files with work only, and for each as many parts as its asanas need. */
export const partsOf = (work: Swept): Swept[] => {
  const pieces = Object.entries(work).filter(([, ids]) => ids.length > 0)
    .map(([file, ids]) => [file, spread(ids, Math.ceil(ids.length / MOST_IN_A_PART))] as const);
  const count = Math.max(0, ...pieces.map(([, parts]) => parts.length));
  return Array.from({ length: count }, (_, i) =>
    Object.fromEntries(pieces.flatMap(([file, parts]) => (parts[i] === undefined ? [] : [[file, parts[i]] as const]))));
};
