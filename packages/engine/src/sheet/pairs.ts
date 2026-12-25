/*
 * Which section and which step of one sheet is which of another. Neither has an id, so they are found by what they say: what
 * is equal first, then what is nearly equal. These rules are ours and no package has them. Of a general comparison only
 * `inCommon` is needed, the textbook longest common subsequence, too little to bring a package for.
 */

/** A step with everything it says as one text. */
export interface ReadStep {
  readonly pose: string;
  readonly content: string;
}

export interface ReadSection<Step extends ReadStep> {
  readonly name: string;
  readonly content: string;
  readonly steps: readonly Step[];
}

/** For something of the first sheet what it is in the second. */
export type Pairs<T> = ReadonlyMap<T, T>;

type Same<T> = (a: T, b: T) => boolean;

/** For every i and j how many pairs the longest row has that starts there or later. */
const commonLengths = <T>(a: readonly T[], b: readonly T[], same: Same<T>): ((i: number, j: number) => number) => {
  const rows = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  const at = (i: number, j: number): number => rows[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      (rows[i] as number[])[j] = same(a[i] as T, b[j] as T) ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  return at;
};

/** The longest row of pairs that stand in the same order in both lists. */
export const inCommon = <T>(a: readonly T[], b: readonly T[], same: Same<T>): [T, T][] => {
  const lengthAt = commonLengths(a, b, same);
  const pairs: [T, T][] = [];
  let [i, j] = [0, 0];
  while (lengthAt(i, j) > 0) {
    const [x, y] = [a[i] as T, b[j] as T];
    const isPair = same(x, y);
    if (isPair) pairs.push([x, y]);
    const skipsA = !isPair && lengthAt(i + 1, j) === lengthAt(i, j);
    i += isPair || skipsA ? 1 : 0;
    j += skipsA ? 0 : 1;
  }
  return pairs;
};

/** Pairs what has no partner yet in both lists: first what stands in the same order, then the rest, wherever it stands. */
const pairUp = <T>(pairs: Map<T, T>, a: readonly T[], b: readonly T[], same: Same<T>): void => {
  const taken = new Set(pairs.values());
  const pair = (x: T, y: T): void => { pairs.set(x, y); taken.add(y); };
  const free = b.filter((y) => !taken.has(y));
  inCommon(a.filter((x) => !pairs.has(x)), free, same).forEach(([x, y]) => pair(x, y));
  for (const x of a.filter((one) => !pairs.has(one))) {
    const y = free.find((other) => !taken.has(other) && same(x, other));
    if (y !== undefined) pair(x, y);
  }
};

const sameContent: Same<{ readonly content: string }> = (a, b) => a.content === b.content;

/** The same section is the one that says the same, else one with the same name, else one that shares a step. */
export const pairSections = <Section extends ReadSection<ReadStep>>(a: readonly Section[], b: readonly Section[]): Pairs<Section> => {
  const pairs = new Map<Section, Section>();
  pairUp(pairs, a, b, sameContent);
  pairUp(pairs, a, b, (x, y) => x.name === y.name);
  pairUp(pairs, a, b, (x, y) => x.steps.some((step) => y.steps.some((other) => sameContent(step, other))));
  return pairs;
};

/** What stands right after the same step, or first in both, and is another pose: there the pose was swapped. */
const pairSwapped = <Step extends ReadStep>(pairs: Map<Step, Step>, a: readonly Step[], b: readonly Step[]): void => {
  const taken = new Set(pairs.values());
  a.forEach((step, index) => {
    const before = b.indexOf(pairs.get(a[index - 1] as Step) as Step);
    const other = index > 0 && before < 0 ? undefined : b[before + 1];
    if (pairs.has(step) || other === undefined || taken.has(other)) return;
    pairs.set(step, other);
    taken.add(other);
  });
};

/**
 * The same step is the one that says the same, else one with the same pose, looked for in its own section before all others.
 * What then has no partner was swapped, added or removed.
 */
export const pairSteps = <Step extends ReadStep>(
  a: readonly ReadSection<Step>[], b: readonly ReadSection<Step>[], sections: Pairs<ReadSection<Step>>,
): Pairs<Step> => {
  const pairs = new Map<Step, Step>();
  const alike = (x: readonly Step[], y: readonly Step[]): void => {
    pairUp(pairs, x, y, sameContent);
    pairUp(pairs, x, y, (step, other) => step.pose === other.pose);
  };
  sections.forEach((y, x) => alike(x.steps, y.steps));
  alike(a.flatMap(({ steps }) => steps), b.flatMap(({ steps }) => steps));
  sections.forEach((y, x) => pairSwapped(pairs, x.steps, y.steps));
  return pairs;
};
