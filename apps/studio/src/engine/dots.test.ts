import { describe, expect, it } from 'vitest';
import { completePose, parsePose, solvePose } from '@franzenzenhofer/asanakit-engine';
import { bundledText } from '../../tests/store-documents.js';
import { dotAt, dotsIn, pointIn, type Dot, type PulledPicture } from './dots.js';
import { landmarkOf, pulledTo, type PartId } from './drag.js';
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
      const point = pointIn(picture, dot);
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

describe('the dot that a finger means', () => {
  const dot = (part: PartId, x: number, depth = 0): Dot => ({ part, x, y: 0, depth });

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
