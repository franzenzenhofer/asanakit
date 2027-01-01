import { describe, expect, test } from 'vitest';
import type { Vec3 } from '../../core/vec3.js';
import type { Rung } from './muscle-strips.js';
import { type Arc, type Look, shownArc, skinDepth } from './shown-arc.js';
import type { Ring } from './skin-rings.js';

const RADIUS = 0.04;
/** A limb that stands, its left side along x and its front along z. */
const ring: Ring = { centre: [0, 0, 0], left: [RADIUS, 0, 0], front: [0, 0, RADIUS], lean: [0, 0, 0] };
const rung = (middle: number, half: number): Rung => ({ ring, middle, half, full: half, width: 2 * half * RADIUS, along: 0.5 });

const fromFront: Look = { toCamera: [0, 0, 1], inPicture: ([x, y, z]: Vec3) => [x, -y, z], unit: 1, scale: 1, band: 0.0135 };
/** How wide an arc looks from the front. */
const widthOf = (arc: Arc | null): number => (arc === null ? 0 : RADIUS * (Math.sin(arc[1]) - Math.sin(arc[0])));

describe('how much of a muscle is shown across its way', () => {
  test('one that faces the camera is as wide as it is', () => {
    const arc = shownArc(rung(0, 0.8), fromFront);
    expect(arc?.[0]).toBeCloseTo(-0.8, 9);
    expect(arc?.[1]).toBeCloseTo(0.8, 9);
  });

  test('one at the edge is a band that begins at the edge and is wide enough to be read', () => {
    const arc = shownArc(rung(Math.PI / 2, 0.6), fromFront);
    expect(RADIUS * (1 - Math.cos(0.6))).toBeLessThan(0.0135);
    expect(arc?.[1]).toBeCloseTo(Math.PI / 2, 9);
    expect(widthOf(arc)).toBeCloseTo(0.0135, 9);
  });

  test('the two edges are mirror images', () => {
    const [left, right] = [shownArc(rung(Math.PI / 2, 0.6), fromFront), shownArc(rung(-Math.PI / 2, 0.6), fromFront)];
    expect(left?.[0]).toBeCloseTo(-(right?.[1] ?? 0), 9);
    expect(left?.[1]).toBeCloseTo(-(right?.[0] ?? 0), 9);
  });

  test('one on the far side of which only the edge comes round is not shown', () => {
    expect(shownArc(rung(2.1, 0.6), fromFront)).toBeNull();
    expect(shownArc(rung(Math.PI, 1), fromFront)).toBeNull();
  });

  test('a band is never wider than the muscle', () => {
    expect(widthOf(shownArc(rung(Math.PI / 2, 0.05), fromFront))).toBeLessThanOrEqual(0.1 * RADIUS + 1e-9);
  });
});

test('the skin is nearest to the camera in the middle of a limb and falls away toward its edge', () => {
  const depthAt = skinDepth(ring, fromFront);
  expect(depthAt([0, 0])).toBeCloseTo(RADIUS, 9);
  expect(depthAt([0.6 * RADIUS, 0])).toBeCloseTo(0.8 * RADIUS, 9);
  expect(depthAt([-RADIUS, 0])).toBeCloseTo(0, 9);
});
