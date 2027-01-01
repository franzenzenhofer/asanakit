/** Lines in short pieces, to ask at every place of them what is near. */
import { add, dist, dot, lerp, scale, sub, type Vec2 } from '../../core/vec2.js';
import type { PartId } from './part.js';
import type { Strand } from './strand.js';
import { isInside, type Scene } from './visibility.js';

/** A short piece of a line. */
export interface Bit {
  readonly part: PartId;
  readonly from: Vec2;
  readonly to: Vec2;
  /** Its direction, of the length 1. */
  readonly way: Vec2;
  readonly isCrease: boolean;
}

export const bitsOf = (part: PartId, { points, creases }: Strand, step: number): Bit[] =>
  points.slice(1).flatMap((end, i) => {
    const start = points[i] as Vec2;
    const length = dist(start, end);
    const count = Math.ceil(length / step - 1e-6);
    const way = length === 0 ? start : scale(sub(end, start), 1 / length);
    return Array.from({ length: count }, (_, k): Bit =>
      ({ part, from: lerp(start, end, k / count), to: lerp(start, end, (k + 1) / count), way, isCrease: creases[i] === true }));
  });

export const middleOf = ({ from, to }: Bit): Vec2 => lerp(from, to, 0.5);

/** In line widths: how far beside a line the edge of the body is looked for. */
const OFF = 0.3;

/** Whether a line has body on both its sides. Every outline runs clockwise in the picture, so what is outside of it lies on the left. */
export const isInner = (bit: Bit, { parts, line }: Scene): boolean => {
  const beside = add(middleOf(bit), scale([bit.way[1], -bit.way[0]], OFF * line));
  return parts.some((part) => part.id !== bit.part && part.id !== 'head' && isInside(part, beside, 0));
};

export const nearestOn = ({ from, to }: Bit, place: Vec2): Vec2 => {
  const way = sub(to, from);
  return lerp(from, to, Math.min(Math.max(dot(sub(place, from), way) / dot(way, way), 0), 1));
};

/** More squares than any picture has from top to bottom. */
const ROWS = 65_536;

/** What has to be added to the number of a square for itself and its eight neighbours. */
const AROUND = [-1, 0, 1].flatMap((right) => [-1, 0, 1].map((down) => right * ROWS + down));

/** Finds the pieces near another one. They are sorted into squares of this size, and what is nearer than that is in the same or the next one. */
export const nearby = (bits: readonly Bit[], size: number): ((bit: Bit) => Bit[]) => {
  const squares = new Map<number, Bit[]>();
  const squareOf = ({ from, to }: Bit): number => Math.floor((from[0] + to[0]) / 2 / size) * ROWS + Math.floor((from[1] + to[1]) / 2 / size);
  for (const bit of bits) {
    const there = squares.get(squareOf(bit));
    if (there === undefined) squares.set(squareOf(bit), [bit]);
    else there.push(bit);
  }
  return (bit) => {
    const own = squareOf(bit);
    const found: Bit[] = [];
    for (const step of AROUND) found.push(...(squares.get(own + step) ?? []));
    return found;
  };
};
