/**
 * Which asanas the tests of the pictures look at. Every test that walks the library gets its list here and nowhere else.
 *
 * `npm run check` looks at a fixed sample, and `npm run sweep` at every asana (`scripts/sweep.ts`): there each test file gets, in each of
 * its parts, the ids that are not known to be green yet.
 */
import { inject, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import type { PoseSpec } from '@franzenzenhofer/asanakit-engine';

declare module 'vitest' {
  interface ProvidedContext {
    /** Only in the sweep: the ids for each test file, by its path from the root of the repository. */
    readonly asanas: Readonly<Record<string, readonly string[]>> | undefined;
  }
}

/** Standing, folded, arched, twisted, inverted, balanced and lying: those of the golden sample. */
const EVERY_KIND = ['tadasana', 'uttanasana', 'urdhva-dhanurasana', 'ardha-matsyendrasana', 'sirsasana', 'bakasana', 'savasana', 'viparita-karani'];

/** Bound, folded and inverted: where the parts of a body lie over each other most. */
const HARD = [
  'baddha-padmasana', 'marichyasana-d', 'garbha-pindasana', 'supta-kurmasana', 'yoga-mudra', 'karnapidasana', 'gomukhasana', 'dwi-pada-sirsasana',
  'karandavasana', 'tittibhasana', 'urdhva-mukha-paschimottanasana', 'pindasana',
];

export const SAMPLE: readonly string[] = [...EVERY_KIND, ...HARD];

/** In milliseconds: what the checks of one test may take for one asana. Only a guard against hangs, for a machine on which much else runs. */
const LIMIT_FOR_ONE = 20_000;

/** An entry of a list of known cases begins with the id of its asana. */
const idIn = (entry: string): string => /^[\w-]+/.exec(entry)?.[0] ?? '';

/** The path of a test file from the root of the repository, which is how the sweep names it. */
const pathOf = (url: string): string => url.slice(url.lastIndexOf('/tests/') + 1);

const idsFor = (url: string, known: readonly string[]): ReadonlySet<string> => {
  const asked = inject('asanas');
  if (asked === undefined) return new Set([...SAMPLE, ...known.map(idIn)]);
  const own = asked[pathOf(url)];
  if (own === undefined) throw new Error(`The sweep has no asanas for ${pathOf(url)}.`);
  return new Set(own);
};

/**
 * The asanas a test file looks at, in the order of the library. The test hands in its own address, `import.meta.url`, and its known cases:
 * their asanas belong to the sample of that file, so that a case that is repaired is noticed at once.
 */
export const asanasFor = (url: string, known: readonly string[] = []): readonly PoseSpec[] => {
  const { poses } = bundledLibrary();
  const ids = idsFor(url, known);
  const missing = [...ids].filter((id) => !poses.has(id));
  if (missing.length > 0) throw new Error(`The library has no ${missing.join(', ')}, which ${pathOf(url)} asks for.`);
  vi.setConfig({ testTimeout: LIMIT_FOR_ONE * Math.max(ids.size, 1) });
  return [...poses.values()].filter(({ id }) => ids.has(id));
};

/** Of a list of known cases those whose asana is looked at. */
export const casesOf = (poses: readonly PoseSpec[], known: readonly string[]): string[] => {
  const ids = new Set(poses.map(({ id }) => id));
  return known.filter((entry) => ids.has(idIn(entry)));
};
