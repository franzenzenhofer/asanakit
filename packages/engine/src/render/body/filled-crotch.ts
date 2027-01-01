/**
 * The arch between the thighs of a filled body. The trunk ends there in the straight edge from hip to hip, and each thigh fills
 * the corner between that edge and itself a little. An outlined body bends its lines instead (`crotch.ts`).
 */
import { add, dist, dot, len, scale, sub, type Vec2 } from '../../core/vec2.js';
import { ARCH, bend, SIDE } from './arch.js';
import { clockwise } from './convex.js';
import type { Taper } from './taper.js';

/**
 * In statures: as far an arch goes into the trunk and into its thigh, so that no light comes through between them. Over a trunk of the other
 * tone it is less, or a bar of the one tone would lie across the other.
 */
export const SEAM = { sameTone: 0.005, otherTone: 0.0005 } as const;

/** In statures: a narrower place between the thighs is a slit, and no arch fits in. */
const NARROW = 0.012;

interface Line {
  readonly from: Vec2;
  readonly to: Vec2;
}

const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];

/** The line that touches two balls on the side of `toward`, or null where one of them lies in the other. */
const besideOf = ({ from, to }: Taper, toward: Vec2): Line | null => {
  const way = sub(to.centre, from.centre);
  const length = len(way);
  const lean = (from.radius - to.radius) / length;
  if (!(Math.abs(lean) < 1)) return null;
  const along = scale(way, 1 / length);
  const sideways: Vec2 = [-along[1], along[0]];
  const side = add(scale(along, lean), scale(sideways, Math.sign(dot(sideways, toward)) * Math.sqrt(1 - lean * lean)));
  return { from: add(from.centre, scale(side, from.radius)), to: add(to.centre, scale(side, to.radius)) };
};

/** Where a line leaves an edge on the way to its end, or null where it does not. */
const leaves = (edge: Line, line: Line): Vec2 | null => {
  const [along, way, apart] = [sub(edge.to, edge.from), sub(line.to, line.from), sub(line.from, edge.from)];
  const turn = cross(along, way);
  if (turn === 0) return null;
  const [onEdge, onLine] = [cross(apart, way) / turn, cross(apart, along) / turn];
  return onEdge > 0 && onEdge < 1 && onLine > -1 && onLine < 1 ? add(edge.from, scale(along, onEdge)) : null;
};

/** What fills a corner up to the bend, as triangles. */
const filling = (corner: Vec2, [leg, edge]: readonly [Vec2, Vec2]): Vec2[][] => {
  const way = [leg, ...bend(leg, corner, edge), edge];
  return way.slice(1).map((point, i) => [corner, way[i] as Vec2, point]);
};

const toward = (from: Vec2, to: Vec2, by: number): Vec2 => add(from, scale(sub(to, from), by / dist(from, to)));

/** How large an arch is, in units of the picture. */
export interface ArchSize {
  /** One stature. */
  readonly unit: number;
  /** As far it goes into the trunk. */
  readonly seam: number;
}

/** The corner between a thigh and the edge from its hip to the other one, filled up to the arch, as convex pieces. */
export const archBeside = (thigh: Taper, other: Taper, { unit, seam }: ArchSize): Vec2[][] => {
  const across = sub(other.from.centre, thigh.from.centre);
  const edge = besideOf({ from: thigh.from, to: other.from }, add(sub(thigh.to.centre, thigh.from.centre), sub(other.to.centre, other.from.centre)));
  const [near, far] = [besideOf(thigh, across), besideOf(other, scale(across, -1))];
  if (edge === null || near === null || far === null) return [];
  const outward = sub(edge.from, thigh.from.centre);
  if ([near, far].some(({ from, to }) => dot(sub(to, from), outward) <= 0)) return [];
  const [corner, opposite] = [leaves(edge, near), leaves(edge, far)];
  // Where the thighs lie over each other there is no way between them.
  if (corner === null || opposite === null || dot(sub(opposite, corner), across) <= 0) return [];
  if (dist(corner, opposite) < NARROW * unit) return [];
  const size = Math.min(ARCH * unit, SIDE * dist(corner, opposite), dist(corner, near.to) / 2);
  const end = toward(corner, opposite, size);
  const up = scale(outward, -seam / thigh.from.radius);
  const aside = scale(sub(near.from, thigh.from.centre), -(SEAM.sameTone * unit) / thigh.from.radius);
  const leg = toward(corner, near.to, size);
  const seams = [[corner, leg, add(leg, aside), add(corner, aside)], [corner, end, add(end, up), add(corner, up)]];
  return [...filling(corner, [leg, end]), ...seams].map(clockwise);
};
