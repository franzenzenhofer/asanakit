import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../core/camera.js';
import type { Vec3 } from '../core/vec3.js';
import { parsePose } from '../format/index.js';
import { renderSvg } from '../render/index.js';
import { solvePose } from '../solve.js';
import { blockShapes } from './block.js';
import { type Box, boxFaces } from './primitives.js';
import type { PropOf } from './shapes.js';

const poseWith = (block: string): ReturnType<typeof parsePose> =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nprops:\n  - { type: block, ${block} }\n`, 't.pose.yaml');

const boxOf = (block: string): Box => {
  const pose = poseWith(block);
  return blockShapes(pose.props[0] as PropOf<'block'>, solvePose(pose)).solid[0] as Box;
};

/** The faces of the block in the picture, as corners. A ruled style writes bare geometry. */
const facesSeen = (block: string, camera: CameraInput): number[][][] => {
  const svg = renderSvg(poseWith(block), { style: 'blueprint', camera });
  const path = /data-prop="block" d="([^"]+)"/.exec(svg)?.[1] ?? '';
  return path
    .split('Z')
    .filter((face) => face !== '')
    .map((face) => face.slice(1).split('L').map((corner) => corner.split(',').map(Number)));
};

const extent = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);

const widthOverHeight = (face: number[][] | undefined): number => {
  const corners = face ?? [];
  return extent(corners.map(([x]) => x ?? 0)) / extent(corners.map(([, y]) => y ?? 0));
};

describe('a block', () => {
  /** The left hand of a standing figure whose arm is held up like this. */
  const under = (arm: string, block = ''): { box: Box; hand: Vec3 } => {
    const pose = parsePose(
      `asanakit: 3\nkind: pose\nid: t\nname: T\nfigure: ${arm}\nprops: [{ type: block, at: handTipL${block} }]\n`,
      't.pose.yaml',
    );
    const skeleton = solvePose(pose);
    return { box: blockShapes(pose.props[0] as PropOf<'block'>, skeleton).solid[0] as Box, hand: skeleton.landmarks.handTipL };
  };
  const FORWARD = '{ joints: { upperArmL: { flex: 90 } } }';
  /** Bent forward from the hips, the arms hang to the floor. */
  const DOWN = '{ joints: { thighL: 110, thighR: 110, upperArmL: 110 }, root: { pitch: 110 } }';
  const heights = (box: Box): number[] => boxFaces(box).flatMap(({ corners }) => corners.map(([, y]) => y));

  test('has its top at the landmark, in depth too', () => {
    const { box, hand } = under(FORWARD);
    expect([box.centre[0], box.centre[2]]).toEqual([hand[0], hand[2]]);
    expect(hand[2]).toBeGreaterThan(0.2);
    expect(Math.max(...heights(box))).toBeCloseTo(hand[1], 9);
  });

  test.each([0, 20, 90])('stands on the floor when the landmark is lower than the block is high, turned by %i', (rotation) => {
    const { box, hand } = under(DOWN, `, height: 0.3, width: 0.4, rotation: ${rotation}`);
    expect(hand[1]).toBeLessThan(0.3);
    expect(Math.min(...heights(box))).toBeCloseTo(0, 9);
  });

  test('that is tilted still bears the landmark on its upper face', () => {
    const { box, hand } = under(FORWARD, ', rotation: 20');
    const slope = Math.cos((20 * Math.PI) / 180);
    expect((hand[1] - box.centre[1]) * slope).toBeCloseTo(box.size[1] / 2, 9);
  });

  test('has the width and height of the file and the depth of a real block', () => {
    expect(boxOf('at: wristL, width: 0.18, height: 0.08').size).toEqual([0.18, 0.08, expect.closeTo(0.12, 12)]);
  });

  test('shows one face to a camera square to it, with the measures of that side', () => {
    const block = 'at: wristL, width: 0.18, height: 0.06';
    const front = facesSeen(block, 'front');
    const profile = facesSeen(block, { azimuth: -90 });
    const above = facesSeen(block, 'top');
    expect([front.length, profile.length, above.length]).toEqual([1, 1, 1]);
    expect(widthOverHeight(front[0])).toBeCloseTo(0.18 / 0.06, 1);
    expect(widthOverHeight(profile[0])).toBeCloseTo(0.12 / 0.06, 1);
    expect(widthOverHeight(above[0])).toBeCloseTo(0.18 / 0.12, 1);
  });

  test('shows three faces to a camera above its corner', () => {
    expect(facesSeen('at: wristL', { azimuth: 30, elevation: 30 })).toHaveLength(3);
  });

  test('is turned by its rotation: at 90 degrees it stands on its end', () => {
    const [face] = facesSeen('at: wristL, width: 0.18, height: 0.06, rotation: 90', 'front');
    expect(widthOverHeight(face)).toBeCloseTo(0.06 / 0.18, 1);
  });
});
