import { describe, expect, it } from 'vitest';
import { completePose, parseAuthoredPose, parsePose, serializePose, solvePose, STYLE_IDS, type PicturePoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { bundledText } from '../../tests/store-documents.js';
import { dotAt, dotsIn, drawnView, pointIn, turnedView, type Dot, type PulledPicture, type PulledView } from './dots.js';
import { landmarkOf, PART_IDS, pulledTo, type PartId } from './drag.js';
import { libraryPoses } from './library.js';
import { figurePicture, roomToPull } from './render.js';

const SIZE = { width: 358, height: 256 };
const pose = parsePose(bundledText('virabhadrasana-b'));
const view = { pose, style: 'stick' } as const;
const picture: PulledPicture = { view, size: SIZE, room: roomToPull(view) };

const dotOf = (dots: readonly Dot[], part: PartId): Dot => {
  const dot = dots.find((one) => one.part === part);
  if (dot === undefined) throw new Error(`no dot for ${part}`);
  return dot;
};

describe('a held picture', () => {
  it('has the place of every dot under it in the room', () => {
    const { landmarks } = solvePose(pose);
    for (const dot of dotsIn(picture)) {
      const point = pointIn(picture, dot.joint);
      landmarks[landmarkOf(dot.part)].forEach((value, i) => expect(point[i]).toBeCloseTo(value, 6));
    }
  });

  it('keeps the dot under the finger and everything else where it is, whatever the asana becomes', () => {
    const before = dotsIn(picture);
    const hand = dotOf(before, 'handL');
    const target = { ...hand, x: hand.x - 20, y: hand.y - 40 };
    let next = pose;
    for (let step = 0; step < 12; step += 1) next = completePose(pulledTo(next, { part: 'handL', start: pose, bothSides: false }, pointIn(picture, target)));
    const after = dotsIn({ ...picture, view: { ...view, pose: next } });
    expect(Math.hypot(dotOf(after, 'handL').x - target.x, dotOf(after, 'handL').y - target.y)).toBeLessThan(3);
    for (const part of ['footL', 'footR', 'hips', 'handR'] as const) {
      expect(dotOf(after, part).x).toBeCloseTo(dotOf(before, part).x, 0);
      expect(dotOf(after, part).y).toBeCloseTo(dotOf(before, part).y, 0);
    }
  });

  it('is as large for the asana as for its original, whichever of them is shown', () => {
    const original = { ...view, pose: parsePose(bundledText('tadasana')) };
    expect(roomToPull(view, original)).toEqual(roomToPull(original, view));
    expect(roomToPull(view, original).width).toBeGreaterThanOrEqual(roomToPull(original).width);
  });

  it('has room for every stretched limb of every asana', () => {
    for (const one of libraryPoses()) {
      const all = { ...picture, view: { ...view, pose: one.pose }, room: roomToPull({ ...view, pose: one.pose }) };
      for (const { x, y } of dotsIn(all)) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(SIZE.width);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(SIZE.height);
      }
      expect(figurePicture(all.view, SIZE, { room: all.room }).svg).toContain('<svg');
    }
  });
});

describe.each(STYLE_IDS)('the dots on a figure in %s', (style) => {
  /** Lying, arched over hands and feet, twisted, and balanced: a body is pressed to the floor in many places there. */
  const BODIES = ['savasana', 'urdhva-dhanurasana', 'ardha-matsyendrasana', 'bakasana', 'viparita-karani'];

  it.each(BODIES)('have their own joint under them: %s', (id) => {
    const one = parsePose(bundledText(id));
    const held: PulledPicture = { view: { pose: one, style }, size: SIZE, room: roomToPull({ pose: one, style }) };
    const { landmarks } = solvePose(one);
    for (const dot of dotsIn(held)) {
      const point = pointIn(held, dot.joint);
      landmarks[landmarkOf(dot.part)].forEach((value, i) => expect(point[i], dot.part).toBeCloseTo(value, 6));
    }
  });

  it('stay under the finger that pulls, as the body settles on the floor again after every step', () => {
    const start = parsePose(bundledText('urdhva-dhanurasana'));
    const held: PulledPicture = { view: { pose: start, style }, size: SIZE, room: roomToPull({ pose: start, style }) };
    const seen = (now: typeof pose): PulledPicture => ({ ...held, view: { pose: now, style } });
    const hand = dotOf(dotsIn(held), 'handL');
    const finger = { ...hand, x: hand.x - 12, y: hand.y - 14 };
    let now = start;
    for (let step = 0; step < 12; step += 1) now = completePose(pulledTo(now, { part: 'handL', start, bothSides: false }, pointIn(seen(now), finger)));
    const { x, y } = dotOf(dotsIn(seen(now)), 'handL');
    expect(Math.hypot(x - finger.x, y - finger.y)).toBeLessThan(2);
  });
});

describe('the dot that a finger means', () => {
  const dot = (part: PartId, x: number, depth = 0): Dot => ({ part, x, y: 0, depth, joint: { x, y: 0, depth } });

  it('is the nearest one, and none beyond the square of a finger', () => {
    const dots = [dot('handL', 0), dot('elbowL', 30)];
    expect(dotAt(dots, { x: 6, y: 0 }, 'elbowL')?.part).toBe('handL');
    expect(dotAt(dots, { x: 25, y: 0 }, undefined)?.part).toBe('elbowL');
    expect(dotAt(dots, { x: 0, y: 23 }, undefined)).toBeUndefined();
  });

  it('is the one in front of two that lie over each other, or the one that is picked already', () => {
    const dots = [dot('kneeR', 0, -1), dot('kneeL', 0, 1)];
    expect(dotAt(dots, { x: 2, y: 0 }, undefined)?.part).toBe('kneeL');
    expect(dotAt(dots, { x: 2, y: 0 }, 'kneeR')?.part).toBe('kneeR');
  });
});

describe('what a pull knows of the figure', () => {
  /** From the front, 2.4 body heights away: what is nearer looks larger. */
  const camera = {
    placeOf: ([x, y, z]: Vec3) => ({ x: 180 + (700 * x) / (2.4 - z), y: 130 - (700 * (y - 0.4)) / (2.4 - z), depth: z }),
    pointAt: ({ x, y, depth }: PicturePoint): Vec3 => [((x - 180) * (2.4 - depth)) / 700, 0.4 + ((130 - y) * (2.4 - depth)) / 700, depth],
  };

  it.each([['drawn', drawnView(picture)], ['in 3D', turnedView(camera, pose)]] as const)('is a dot on every part, and the point of the room under it: %s', (_, seen) => {
    const { landmarks } = solvePose(pose);
    expect(seen.dots.map(({ part }) => part)).toEqual(PART_IDS);
    for (const dot of seen.dots) seen.pointAt(dot.joint).forEach((value, i) => expect(value).toBeCloseTo(landmarks[landmarkOf(dot.part)][i] ?? NaN, 6));
  });

  it.each<[PartId, number, number]>([['handR', -0.03, 0.08], ['handL', -0.1, 0.2], ['hips', 0, -0.05], ['footR', 0.05, 0.1]])('is the same pull in 2D and in 3D from the same angle, letter by letter: %s', (part, right, up) => {
    const own = parseAuthoredPose(bundledText('virabhadrasana-b'));
    const pulledIn = (seen: PulledView): string => {
      const dot = dotOf(seen.dots, part);
      const [from, beside] = [seen.pointAt(dot), seen.pointAt({ ...dot, x: dot.x + 1 })];
      const pixels = 1 / (beside[0] - from[0]);
      let next = own;
      for (let step = 1; step <= 12; step += 1) {
        const finger = { ...dot, x: dot.x + (right * pixels * step) / 12, y: dot.y - (up * pixels * step) / 12 };
        next = pulledTo(next, { part, start: own, bothSides: false }, seen.pointAt(finger));
      }
      return serializePose(next);
    };
    const drawn = pulledIn(drawnView({ ...picture, view: { ...view, camera: { azimuth: 0, elevation: 0, roll: 0 } } }));
    expect(drawn).not.toBe(serializePose(own));
    expect(pulledIn(turnedView(camera, pose))).toBe(drawn);
  });
});
