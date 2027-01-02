/**
 * Which asanas and sheets the tests of the pictures look at. Every test that walks the library gets its list here and nowhere else.
 *
 * `npm run check` looks at a fixed sample, and `npm run sweep` at every one (`scripts/sweep.ts`): there each test file gets, in each of
 * its parts, the ids that are not known to be green yet.
 */
import { inject, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import type { PoseSpec, SheetSpec } from '@franzenzenhofer/asanakit-engine';

declare module 'vitest' {
  interface ProvidedContext {
    /** Only in the sweep: the ids for each test file, by its path from the root of the repository. */
    readonly swept: Readonly<Record<string, readonly string[]>> | undefined;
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

/** One with five sections, and one of figures that lie on blankets and blocks. */
const SHEETS = ['hatha-beginner', 'evening-rest'];

/** In milliseconds: what the checks of one test may take for one asana, and for one sheet. Only a guard against hangs, for a machine on which much else runs. */
const LIMIT_FOR_ONE = 20_000;
const LIMIT_FOR_SHEET = 120_000;

/** An entry of a list of known cases begins with the id of its asana. */
const idIn = (entry: string): string => /^[\w-]+/.exec(entry)?.[0] ?? '';

/** The path of a test file from the root of the repository, which is how the sweep names it. */
const pathOf = (url: string): string => url.slice(url.lastIndexOf('/tests/') + 1);

const idsFor = (url: string, sample: readonly string[]): ReadonlySet<string> => {
  const asked = inject('swept');
  if (asked === undefined) return new Set(sample);
  const own = asked[pathOf(url)];
  if (own === undefined) throw new Error(`The sweep has nothing for ${pathOf(url)}.`);
  return new Set(own);
};

/** In the order of the library. */
const pickedFrom = <Item>(all: ReadonlyMap<string, Item>, ids: ReadonlySet<string>, url: string): Item[] => {
  const missing = [...ids].filter((id) => !all.has(id));
  if (missing.length > 0) throw new Error(`The library has no ${missing.join(', ')}, which ${pathOf(url)} asks for.`);
  return [...all].filter(([id]) => ids.has(id)).map(([, item]) => item);
};

/**
 * The asanas a test file looks at, in the order of the library. The test hands in its own address, `import.meta.url`, and its known cases:
 * their asanas belong to the sample of that file, so that a case that is repaired is noticed at once.
 */
export const asanasFor = (url: string, known: readonly string[] = []): readonly PoseSpec[] => {
  const poses = pickedFrom(bundledLibrary().poses, idsFor(url, [...SAMPLE, ...known.map(idIn)]), url);
  vi.setConfig({ testTimeout: LIMIT_FOR_ONE * Math.max(poses.length, 1) });
  return poses;
};

/** The same for the sheets. A test file looks at asanas or at sheets, never at both, because the sweep hands it one list. */
export const sheetsFor = (url: string): readonly SheetSpec[] => {
  const sheets = pickedFrom(bundledLibrary().sheets, idsFor(url, SHEETS), url);
  vi.setConfig({ testTimeout: LIMIT_FOR_SHEET });
  return sheets;
};

/** Of a list of known cases those whose asana is looked at. */
export const casesOf = (poses: readonly PoseSpec[], known: readonly string[]): string[] => {
  const ids = new Set(poses.map(({ id }) => id));
  return known.filter((entry) => ids.has(idIn(entry)));
};
