/** Which parts of another sheet somebody has ticked, to take them over. */
import type { ChosenSection, StepPlace } from '@franzenzenhofer/asanakit-engine';

/**
 * By the index of a section, the indexes of its steps. A section that has none of its steps ticked is not in here, so one that is
 * in here with nothing has no steps at all and was ticked itself.
 */
export type Ticked = ReadonlyMap<number, ReadonlySet<number>>;

/** As a check box shows it. */
export type Tick = boolean | 'mixed';

export const NOTHING: Ticked = new Map();

const allOf = (count: number): ReadonlySet<number> => new Set(Array.from({ length: count }, (_, step) => step));

/** `counts`: how many steps each section of the sheet has. */
export const everything = (counts: readonly number[]): Ticked => new Map(counts.map((count, section) => [section, allOf(count)]));

export const tickOf = (ticked: Ticked, section: number, count: number): Tick => {
  const steps = ticked.get(section);
  if (steps === undefined) return false;
  return steps.size === count || 'mixed';
};

export const tickOfAll = (ticked: Ticked, counts: readonly number[]): Tick => {
  if (ticked.size === 0) return false;
  return counts.every((count, section) => tickOf(ticked, section, count) === true) || 'mixed';
};

export const toggleAll = (ticked: Ticked, counts: readonly number[]): Ticked => (tickOfAll(ticked, counts) === true ? NOTHING : everything(counts));

const without = (ticked: Ticked, section: number): Ticked => new Map([...ticked].filter(([index]) => index !== section));

/** One of which only some steps are ticked gets them all. */
export const toggleSection = (ticked: Ticked, section: number, count: number): Ticked =>
  (tickOf(ticked, section, count) === true ? without(ticked, section) : new Map([...ticked, [section, allOf(count)]]));

export const toggleStep = (ticked: Ticked, { section, step }: StepPlace): Ticked => {
  const steps = ticked.get(section) ?? new Set<number>();
  const next = new Set(steps.has(step) ? [...steps].filter((other) => other !== step) : [...steps, step]);
  return next.size === 0 ? without(ticked, section) : new Map([...ticked, [section, next]]);
};

/** In the order of the sheet they come from, whatever was ticked first. */
export const chosenParts = (ticked: Ticked, counts: readonly number[]): readonly ChosenSection[] => counts.flatMap((count, section): ChosenSection[] => {
  const steps = ticked.get(section);
  if (steps === undefined) return [];
  return [steps.size === count ? { section } : { section, steps: [...steps].toSorted((one, other) => one - other) }];
});

export const tickedSteps = (ticked: Ticked): number => [...ticked.values()].reduce((sum, steps) => sum + steps.size, 0);
