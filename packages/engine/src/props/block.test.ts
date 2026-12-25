import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../core/camera.js';
import { parsePose } from '../format/index.js';
import { renderSvg } from '../render/index.js';
import { solvePose } from '../solve.js';
import { blockShapes } from './block.js';
import type { Box } from './primitives.js';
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
  test('stands in the room where its landmark is, in depth too', () => {
    const pose = parsePose(
      'asanakit: 3\nkind: pose\nid: t\nname: T\nfigure: { joints: { upperArmL: { flex: 90 } } }\nprops: [{ type: block, at: handTipL }]\n',
      't.pose.yaml',
    );
    const skeleton = solvePose(pose);
    const [box] = blockShapes(pose.props[0] as PropOf<'block'>, skeleton).solid;
    expect((box as Box).centre).toEqual(skeleton.landmarks.handTipL);
    expect((box as Box).centre[2]).toBeGreaterThan(0.2);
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
