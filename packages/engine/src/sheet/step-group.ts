/*
 * What is done to several steps at once. They are named by the places they have now, in any order, and stay in the order
 * of the sheet. A group that moves ends up side by side, wherever its steps were before.
 */
import type { SheetSpecInput } from '../format/index.js';
import { addStep, placeBeside, removeStep, stepAt, type SheetStep, type StepPlace } from './ops.js';

const before = (one: StepPlace, other: StepPlace): number => one.section - other.section || one.step - other.step;

/** In the order of the sheet, each once. */
const inOrder = (places: readonly StepPlace[]): StepPlace[] =>
  places.toSorted(before).filter((place, index, all) => all.findIndex((other) => before(place, other) === 0) === index);

/** Puts them side by side, the first one to `place`. */
const addSteps = (sheet: SheetSpecInput, { section, step }: StepPlace, steps: readonly SheetStep[]): SheetSpecInput =>
  steps.reduce((next, one, index) => addStep(next, section, one, step + index), sheet);

export const removeSteps = (sheet: SheetSpecInput, places: readonly StepPlace[]): SheetSpecInput =>
  inOrder(places).reduceRight(removeStep, sheet);

/** The copies are steps of their own and stand together, right after the last of the steps they were made from. */
export const duplicateSteps = (sheet: SheetSpecInput, places: readonly StepPlace[]): SheetSpecInput => {
  const group = inOrder(places);
  const last = group.at(-1);
  return last === undefined ? sheet : addSteps(sheet, { ...last, step: last.step + 1 }, group.map((place) => ({ ...stepAt(sheet, place) })));
};

/** `to` is the place the first of them has afterwards. The others follow it. */
export const moveSteps = (sheet: SheetSpecInput, places: readonly StepPlace[], to: StepPlace): SheetSpecInput =>
  addSteps(removeSteps(sheet, places), to, inOrder(places).map((place) => stepAt(sheet, place)));

/**
 * Where the first of them goes when the group moves by one: past the step before it or after it, or over the border into the
 * section beside it. Nothing when the first step of the sheet should go up, or the last one down.
 */
export const placeGroupBeside = (sheet: SheetSpecInput, places: readonly StepPlace[], direction: 'up' | 'down'): StepPlace | undefined => {
  const group = inOrder(places);
  group.forEach((place) => stepAt(sheet, place));
  const edge = group.at(direction === 'up' ? 0 : -1);
  if (edge === undefined) return undefined;
  const beside = placeBeside(sheet, edge, direction);
  if (direction === 'up' || beside?.section !== edge.section) return beside;
  // Those that stand before the last one in its section leave with it, so everything there moves up.
  const others = group.filter(({ section }) => section === beside.section).length - 1;
  return { ...beside, step: beside.step - others };
};
