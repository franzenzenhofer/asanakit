import { completeSheet, expandSheet, type PoseSpec, type SearchablePose, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { cardFigures } from './card-figures.js';
import { bundledLibrary } from './library.js';
import type { StyledView } from './render.js';

/** A bundled sheet as a list shows it, and what a search finds it by. */
export interface Series extends SearchablePose {
  /** The first figure, as for every other sheet. */
  readonly cover: StyledView | undefined;
  /** Figures from all over it, the ones that read best small: the first ones of most series are alike. */
  readonly sample: readonly StyledView[];
  readonly steps: number;
}

/** What a first visit begins with, in this order. Every other series follows by how easy it is. */
export const BEGIN_WITH: readonly string[] = ['hatha-beginner'];

interface Graded {
  readonly series: Series;
  /** The mean of its asanas, from 1 to 5. */
  readonly difficulty: number;
}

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
      sample: cardFigures(different.map(viewOf)),
      steps: sections.reduce((sum, { steps }) => sum + steps.length, 0),
    },
  };
};

/** Its place in `BEGIN_WITH`. Those that are not named there share the place after it. */
const placeOf = ({ series: { id } }: Graded): number => (BEGIN_WITH.includes(id) ? BEGIN_WITH.indexOf(id) : BEGIN_WITH.length);

let listed: readonly Series[] | undefined;

/**
 * Every series that comes with the Studio: what a first visit begins with, then the easiest first. The same objects every
 * time: a figure without a hash is drawn again when its pose is another object, and names are folded once.
 */
export const allSeries = (): readonly Series[] => (listed ??= [...bundledLibrary().sheets.values()]
  .map(grade).toSorted((one, other) => placeOf(one) - placeOf(other) || one.difficulty - other.difficulty).map(({ series }) => series));
