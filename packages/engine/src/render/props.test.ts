/** Floor, wall and strap in the picture. That they stand right in the room is tested beside their modules in `props/`. */
import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../core/camera.js';
import type { Vec2 } from '../core/vec2.js';
import { completePose, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { renderSvg } from './index.js';

/** One line of a prop: its corners in the picture, and whether it comes back to its first one. */
interface DrawnLine {
  readonly corners: readonly Vec2[];
  readonly isClosed: boolean;
}

/** A person who stands with the left arm held out to the side, among these things. */
const poseAmong = (props: PoseSpecInput['props']): PoseSpec => completePose({
  asanakit: 4, kind: 'pose', id: 't', name: 'T', props, figure: { joints: { upperArmL: { abduct: 80 } } },
});

/** The lines of the first prop. A ruled style writes bare geometry, so they are the edges themselves. */
const drawnLines = (pose: PoseSpec, camera: CameraInput): DrawnLine[] => {
  const type = pose.props[0]?.type;
  const path = new RegExp(`data-prop="${type}" d="([^"]+)"`).exec(renderSvg(pose, { style: 'blueprint', camera }))?.[1];
  if (path === undefined) throw new Error(`No ${type} is drawn`);
  return path.split('M').slice(1).map((line) => ({
    corners: line.replace('Z', '').split('L').map((corner) => corner.split(',').map(Number) as [number, number]),
    isClosed: line.endsWith('Z'),
  }));
};

/** How far a line reaches across (0) or down (1) the picture. */
const extentOf = ({ corners }: DrawnLine, axis: 0 | 1): number => {
  const values = corners.map((corner) => corner[axis]);
  return Math.max(...values) - Math.min(...values);
};

type PropInput = NonNullable<PoseSpecInput['props']>[number];

/** The one line that is drawn of a prop. */
const seenFrom = (camera: CameraInput, prop: PropInput): DrawnLine => {
  const lines = drawnLines(poseAmong([prop]), camera);
  expect(lines).toHaveLength(1);
  return lines[0] as DrawnLine;
};

const WALL: PropInput = { type: 'wall' };
const GROUND: PropInput = { type: 'ground' };
const strap = (sag: number): PropInput => ({ type: 'strap', from: 'handTipL', to: 'toeR', sag });

test('the line of the floor ends inside a picture that fits closely round its figure', () => {
  const width = 200;
  const svg = renderSvg(poseAmong([{ type: 'mat' }]), { camera: 'front', width, height: 800, stand: { scale: 260, floor: 700, middle: 0.175 } });
  const d = /data-prop="mat"[^>]* d="([^"]+)"/.exec(svg)?.[1] ?? '';
  const across = [...d.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map(([, x]) => Number(x));
  expect(across.length).toBeGreaterThan(0);
  expect(Math.min(...across)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...across)).toBeLessThanOrEqual(width);
});

describe('a wall in the picture', () => {
  test.each([{ azimuth: 90 }, { azimuth: -90 }])('is one upright line in side view, from %o', (camera) => {
    const line = seenFrom(camera, WALL);
    expect(line.corners).toHaveLength(2);
    expect(line.isClosed).toBe(false);
    expect(extentOf(line, 0)).toBeCloseTo(0, 3);
    expect(extentOf(line, 1)).toBeGreaterThan(100);
  });

  test('is the edge of a plane in top view', () => {
    const line = seenFrom('top', WALL);
    expect(line.corners).toHaveLength(2);
    expect(extentOf(line, 1)).toBeCloseTo(0, 3);
    expect(extentOf(line, 0)).toBeGreaterThan(100);
    // Turned by 30 degrees in the room, it is turned by 30 degrees on the floor plan.
    const turned = seenFrom('top', { ...WALL, yaw: 30 });
    expect(extentOf(turned, 1) / extentOf(turned, 0)).toBeCloseTo(Math.tan(Math.PI / 6), 3);
  });

  test('is an outline with four corners to anybody who stands before it or looks from a corner', () => {
    for (const camera of ['front', 'back', { azimuth: 40, elevation: 25 }] as const) {
      expect(seenFrom(camera, WALL)).toMatchObject({ isClosed: true, corners: { length: 4 } });
    }
  });

  test('is behind a blanket that lies at it, from every side', () => {
    for (const camera of ['front', 'back'] as const) {
      const svg = renderSvg(poseAmong([{ type: 'blanket', at: [0, 0.2] }, WALL]), { style: 'stick', camera });
      expect(svg.indexOf('data-prop="wall"'), camera).toBeLessThan(svg.indexOf('data-prop="blanket"'));
    }
  });

  test('never covers the figure, not even for a camera behind it', () => {
    const svg = renderSvg(poseAmong([WALL]), { style: 'blueprint', camera: 'back' });
    expect(/<path data-prop="wall"[^>]*>/.exec(svg)?.[0]).toContain('fill="none"');
  });
});

describe('the ground in the picture', () => {
  test.each([0, 6, 45, 63, 90, 180].map((azimuth) => ({ azimuth })))('is one level line from eye level, from %o', (camera) => {
    const line = seenFrom(camera, GROUND);
    expect(line).toMatchObject({ isClosed: false, corners: { length: 2 } });
    expect(extentOf(line, 1)).toBeCloseTo(0, 3);
  });

  test('is a circle from above and flatter the lower the camera stands', () => {
    const flatness = (camera: CameraInput): number => {
      const line = seenFrom(camera, GROUND);
      expect(line.isClosed).toBe(true);
      return extentOf(line, 1) / extentOf(line, 0);
    };
    expect(flatness('top')).toBeCloseTo(1, 2);
    expect(flatness({ azimuth: 20, elevation: 30 })).toBeCloseTo(0.5, 2);
  });
});

describe('a mat in the picture', () => {
  const MAT: PropInput = { type: 'mat' };

  test.each([{ azimuth: 90 }, { azimuth: 30, elevation: 0.2 }, 'front'] as const)('that is seen along its plane is one open line, from %o', (camera) => {
    expect(seenFrom(camera, MAT)).toMatchObject({ isClosed: false, corners: { length: 2 } });
  });

  test('is a closed line for a camera that looks down on it', () => {
    expect(seenFrom({ azimuth: 30, elevation: 20 }, MAT)).toMatchObject({ isClosed: true, corners: { length: 4 } });
  });

  test('of which the pen draws one stroke that goes one way, and never farther off the level than it is wide', () => {
    const svg = renderSvg(poseAmong([MAT]), { style: 'stick', camera: { azimuth: 90 }, width: 600, height: 600 });
    const d = /data-prop="mat" d="([^"]+)"/.exec(svg)?.[1] ?? '';
    const points = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]): Vec2 => [Number(x), Number(y)]);
    const ys = points.map(([, y]) => y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(3 * 0.008 * 600);
    // Out along one edge of the ink and back along the other: its outline turns round twice.
    const ways = points.slice(1).map(([x], i) => x - (points[i] as Vec2)[0]).filter((step) => Math.abs(step) > 5).map(Math.sign);
    expect(ways.filter((way, i) => i > 0 && way !== ways[i - 1])).toHaveLength(1);
  });
});

describe('a strap in the picture', () => {
  test('that hangs shows no sag to a camera straight above it', () => {
    const bend = (camera: 'front' | 'top'): number => {
      const { corners } = seenFrom(camera, strap(0.4));
      const [a, middle, b] = [corners[0], corners[4], corners.at(-1)] as [Vec2, Vec2, Vec2];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return Math.abs((b[0] - a[0]) * (middle[1] - a[1]) - (b[1] - a[1]) * (middle[0] - a[0])) / length / length;
    };
    expect(bend('top')).toBeLessThan(0.001);
    expect(bend('front')).toBeGreaterThan(0.05);
  });

  test('is an open line that is seen from the side too', () => {
    const line = seenFrom({ azimuth: 90 }, strap(0.02));
    expect(line.isClosed).toBe(false);
    expect(extentOf(line, 1)).toBeGreaterThan(100);
  });
});
