/**
 * What goes down first. The marks of the body are sorted by their depth (in a filled body that
 * is the place in its pile, `body/pile.ts`), and a prop comes after everything that it hides
 * (`hiding.ts`) and before everything else. A mat is as deep as the whole room, so its middle would say nothing about
 * whether a foot stands on it; which side of it the foot is on does.
 */
import type { Vec3 } from '../core/vec3.js';
import type { SvgNode } from './svg.js';

/** From one point in the room to another. */
export type Segment = readonly [Vec3, Vec3];

/** Something to paint. */
export interface Mark {
  readonly node: SvgNode;
  /** Where it is in the room: lines that run through it. */
  readonly lines: readonly Segment[];
}

/** Something at a depth. What is farther goes down first. */
export interface Deep {
  readonly depth: number;
  /** Orders what lies at one depth. */
  readonly key: string;
}

/** Something to paint, at a depth. */
export interface Primitive extends Mark, Deep {}

/** A mark of the furniture. */
export interface PropMark extends Mark {
  readonly hides: (lines: readonly Segment[]) => boolean;
}

/**
 * Marks closer to each other than this, in statures, are equally far away: ten times what the rounding of an angle in a
 * file can move them, and a fiftieth of a millimetre on a person.
 */
const SAME_DEPTH = 1e-5;

/** Nearer than something else by less than anything that can be seen, and by enough not to count as equally far away. */
export const JUST_IN_FRONT = 2 * SAME_DEPTH;

const byKey = (a: Deep, b: Deep): number => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * Farthest first. Marks that are equally far away are in the order of their keys, or the dust of the last digit would
 * say which leg crosses over the other. By code point, never by locale: every machine must write the same bytes for the
 * same pose. The marks are compared with their neighbours and not put on a grid, whose edges could part two equal ones.
 */
export const inPaintOrder = <Item extends Deep>(marks: readonly Item[]): Item[] => {
  const layers: Item[][] = [];
  for (const mark of [...marks].sort((a, b) => a.depth - b.depth)) {
    const layer = layers.at(-1);
    const nearest = layer?.at(-1);
    if (layer === undefined || nearest === undefined || mark.depth - nearest.depth > SAME_DEPTH) layers.push([mark]);
    else layer.push(mark);
  }
  return layers.flatMap((layer) => layer.sort(byKey));
};

/**
 * The props as they are listed and then the body, except that whatever a prop hides goes down before it. Where three
 * things hide each other in a ring, the one that is listed first stays first.
 */
export const withProps = (props: readonly PropMark[], body: readonly Mark[]): Mark[] => {
  const painted = new Set<Mark>();
  const begun = new Set<Mark>();
  const paintProp = (prop: PropMark): void => {
    if (begun.has(prop)) return;
    begun.add(prop);
    for (const other of props) if (other !== prop && prop.hides(other.lines)) paintProp(other);
    for (const mark of body) if (prop.hides(mark.lines)) painted.add(mark);
    painted.add(prop);
  };
  props.forEach(paintProp);
  body.forEach((mark) => painted.add(mark));
  return [...painted];
};
