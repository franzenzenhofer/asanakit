import { completeSheet, expandSheet, type PoseSpec, type SearchablePose, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from './library.js';
import type { StyledView } from './render.js';

/** A bundled sheet as a list shows it, and what a search finds it by. */
export interface Series extends SearchablePose {
  /** The first figure, as for every other sheet. */
  readonly cover: StyledView | undefined;
  /** Three figures from all over it: the first ones of most series are alike. */
  readonly sample: readonly StyledView[];
  readonly steps: number;
}

interface Graded {
  readonly series: Series;
  /** The mean of its asanas, from 1 to 5. */
  readonly difficulty: number;
}

/** From the middle of each third. */
const PLACES = [1 / 6, 3 / 6, 5 / 6] as const;

const meanOf = (numbers: readonly number[]): number => numbers.reduce((sum, one) => sum + one, 0) / Math.max(numbers.length, 1);

const grade = (sheet: SheetSpecInput): Graded => {
  const { poses } = bundledLibrary();
  const written = completeSheet(sheet);
  // An asana that the library lacks is left out here, and `expandSheet` refuses a sheet that names it.
  const whole = { ...written, poses: written.poses.map((entry) => poses.get(entry.id)).filter((pose) => pose !== undefined) };
  const { id, name, sections, print: { style } } = written;
  const shown = expandSheet(whole).map(({ pose }) => pose);
  const different = [...new Map(shown.map((pose) => [pose.id, pose])).values()];
  const viewOf = (pose: PoseSpec): StyledView => ({ pose, style });
  return {
    difficulty: meanOf(different.flatMap(({ difficulty }) => difficulty ?? [])),
    series: {
      id, name, aliases: [], tags: [],
      cover: shown.slice(0, 1).map(viewOf)[0],
      sample: PLACES.flatMap((place) => different[Math.floor(place * different.length)] ?? []).map(viewOf),
      steps: sections.reduce((sum, { steps }) => sum + steps.length, 0),
    },
  };
};

let listed: readonly Series[] | undefined;

/**
 * Every series that comes with the Studio, the easiest first. The same objects every time: a figure without a hash is drawn
 * again when its pose is another object, and names are folded once.
 */
export const allSeries = (): readonly Series[] => (listed ??= [...bundledLibrary().sheets.values()]
  .map(grade).toSorted((one, other) => one.difficulty - other.difficulty).map(({ series }) => series));
