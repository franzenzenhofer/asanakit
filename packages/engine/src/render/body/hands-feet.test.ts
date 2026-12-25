/** Hands and feet with a shape, measured in the drawing of a standing figure whose palms face forward. */
import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../../core/camera.js';
import type { Vec2 } from '../../core/vec2.js';
import { parsePose, type PoseSpec } from '../../format/index.js';
import { projectLandmarks, renderSvg, type RenderOptions } from '../index.js';
import { sceneOf } from '../scene.js';

const poseWith = (joints: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  joints: ${joints}\n`, 't.pose.yaml');
const STANDING = poseWith('{}');

/** Whole shapes, without the gaps where another part runs in front (interrupted.test.ts). */
const solid = (camera: CameraInput): RenderOptions => ({ camera, width: 1000, height: 1000, styleOverride: { figure: { body: 'solid', occlusionGap: 0 } } });
const outline = (camera: CameraInput, strokeWidth: number): RenderOptions => ({ camera, styleOverride: { hand: 0, figure: { body: 'outline', strokeWidth } } });

/** The ends of the lines and curves of a path. */
const pointsOf = (d: string): Vec2[] =>
  [...d.matchAll(/[MLQ]([^A-Z]+)/g)].map(([, written = '']) => written.split(',').slice(-2).map(Number) as unknown as Vec2);

const drawn = (pose: PoseSpec, bone: string, options: RenderOptions): Vec2[] => {
  const d = new RegExp(`<path data-bone="${bone}"[^>]* d="([^"]+)"`).exec(renderSvg(pose, options))?.[1];
  if (d === undefined) throw new Error(`Nothing is drawn for ${bone}`);
  return pointsOf(d);
};

const extent = (points: readonly Vec2[], axis: 0 | 1): number => {
  const values = points.map((point) => point[axis]);
  return Math.max(...values) - Math.min(...values);
};

const unit = (options: RenderOptions): number => sceneOf(STANDING, options).ctx.proj.s;

describe('a hand', () => {
  test('is broad from the front and flat from its edge', () => {
    const across = (camera: CameraInput): number => extent(drawn(STANDING, 'handL', solid(camera)), 0) / unit(solid(camera));
    expect(across('front')).toBeGreaterThan(0.055);
    expect(across({ azimuth: 90 })).toBeCloseTo(2 * 0.014, 2);
  });

  test('is turned by the roll of its bone', () => {
    const turned = poseWith('{ handL: { twist: 90 } }');
    expect(extent(drawn(turned, 'handL', solid('front')), 0)).toBeCloseTo(extent(drawn(STANDING, 'handL', solid({ azimuth: 90 })), 0), 0);
  });

  test.each(['front', 'back'] as const)('has its thumb on the outer side, seen from the %s', (camera) => {
    const { hipCenter, wristL, wristR } = projectLandmarks(STANDING, solid(camera));
    for (const [bone, wrist] of [['handL', wristL], ['handR', wristR]] as const) {
      const outward = Math.sign(wrist.x - hipCenter.x);
      const reach = drawn(STANDING, bone, solid(camera)).map(([x]) => (x - wrist.x) * outward);
      expect(Math.max(...reach) / unit(solid(camera)), `${bone}, outer side`).toBeGreaterThan(0.035);
      expect(-Math.min(...reach) / unit(solid(camera)), `${bone}, inner side`).toBeLessThan(0.025);
    }
  });
});

describe('a foot', () => {
  test('stands on the floor with heel and toes, seen from its side', () => {
    const options = solid({ azimuth: 90 });
    const { ankleL, toeL } = projectLandmarks(STANDING, options);
    const foot = drawn(STANDING, 'footL', options);
    const lowest = Math.max(...foot.map(([, y]) => y));
    expect((lowest - toeL.y) / unit(options), 'below the toe, which is on the floor').toBeCloseTo(0, 3);
    const onFloor = foot.filter(([, y]) => lowest - y < 0.004 * unit(options)).map(([x]) => (x - ankleL.x) / unit(options));
    // From the left the figure looks to the left.
    expect(Math.max(...onFloor), 'the heel behind the ankle').toBeGreaterThan(0.01);
    expect(Math.min(...onFloor), 'the toes in front of it').toBeLessThan(-0.07);
  });
});

test.each(['handL', 'footL'])('%s is the mirror image of the other side from the front', (left) => {
  const right = drawn(STANDING, left.replace('L', 'R'), solid('front'));
  const gaps = drawn(STANDING, left, solid('front')).map(([x, y]) => Math.min(...right.map(([rx, ry]) => Math.hypot(1000 - rx - x, ry - y))));
  expect(Math.max(...gaps)).toBeLessThan(0.02);
});

describe('an outline', () => {
  const insideOf = (bone: string, options: RenderOptions): Vec2[] => {
    const d = new RegExp(`data-bone="${bone}"[^>]*>\\s*<path data-part="limb-inside" d="([^"]+)"`).exec(renderSvg(STANDING, options))?.[1];
    if (d === undefined) throw new Error(`${bone} has no inside`);
    return pointsOf(d);
  };

  test('leaves half its width of a hand inside', () => {
    const options = outline('front', 0.008);
    const [outer, inner] = [drawn(STANDING, 'handL', options), insideOf('handL', options)];
    expect((extent(outer, 0) - extent(inner, 0)) / unit(options)).toBeCloseTo(2 * 0.008, 3);
  });

  test('that is thicker than a hand leaves nothing inside, and does not turn it inside out', () => {
    const options = outline({ azimuth: 90 }, 0.05);
    expect(extent(insideOf('handL', options), 0) / unit(options)).toBeLessThan(0.001);
  });
});
