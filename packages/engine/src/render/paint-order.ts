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
  readonly isBeside: (lines: readonly Segment[]) => boolean;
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

/** In statures: two bones whose ends are this near to each other have a joint there. */
const JOINED = 1e-3;

const areJoined = (a: Mark, b: Mark): boolean => {
  const ends = b.lines.flat();
  return a.lines.flat().some(([x, y, z]) => ends.some((end) => Math.max(Math.abs(end[0] - x), Math.abs(end[1] - y), Math.abs(end[2] - z)) < JOINED));
};

/**
 * What a prop hides, and what is joined to that and lies beside the prop: of an arm behind a blanket the hand may reach past
 * its corner. If that came after the blanket, its round end would cover the corner.
 */
const hiddenBy = ({ hides, isBeside }: PropMark, body: readonly Mark[]): ReadonlySet<Mark> => {
  const hidden = new Set(body.filter(({ lines }) => hides(lines)));
  const beside = hidden.size === 0 ? [] : body.filter((mark) => !hidden.has(mark) && isBeside(mark.lines));
  // A set is walked to its end also where it grows on the way.
  for (const mark of hidden) for (const other of beside) if (areJoined(mark, other)) hidden.add(other);
  return hidden;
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
    const hidden = hiddenBy(prop, body);
    for (const mark of body) if (hidden.has(mark)) painted.add(mark);
    painted.add(prop);
  };
  props.forEach(paintProp);
  body.forEach((mark) => painted.add(mark));
  return [...painted];
};
