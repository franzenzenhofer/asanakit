/**
 * An arch between the thighs that has lost its trunk. The arch bridges the corner between a thigh and the trunk (`filled-crotch.ts`). Where
 * a foot or a hand lies over the trunk and under the thigh, the trunk keeps clear of it there, and the arch would stand
 * in that gap as a splinter.
 */
import { sharedBy } from './convex.js';
import type { Figure, Stack } from './figures.js';

const hasLostTrunk = (thigh: Figure, { figures, isOver }: Stack): boolean => {
  const arch = thigh.outlines.filter((_, i) => thigh.pieces[i]?.isArch === true);
  if (arch.length === 0 || !isOver(thigh.part, 'torso')) return false;
  const between = figures.filter(({ part, parent }) => parent !== 'torso' && isOver(part, 'torso') && isOver(thigh.part, part));
  return between.some((front) => front.coversFor(thigh).some(({ narrow }) => arch.some((piece) => sharedBy(piece, narrow) !== null)));
};

/** The same parts, and a thigh whose arch has lost the trunk has none. */
export const withoutLostArches = (stack: Stack): Stack => ({
  ...stack,
  figures: stack.figures.map((figure) => {
    if (!hasLostTrunk(figure, stack)) return figure;
    const isOwn = (_: unknown, i: number): boolean => figure.pieces[i]?.isArch !== true;
    return { ...figure, pieces: figure.pieces.filter(isOwn), outlines: figure.outlines.filter(isOwn) };
  }),
});
