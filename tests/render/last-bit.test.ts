import { describe, expect, test } from 'vitest';
import type { CameraPresetId } from '../../packages/engine/src/core/camera.js';
import { DEFAULT_RIG } from '../../packages/engine/src/core/rig.js';
import { solveSkeleton } from '../../packages/engine/src/core/skeleton.js';
import type { Skeleton } from '../../packages/engine/src/core/types.js';
import type { Vec3 } from '../../packages/engine/src/core/vec3.js';
import { loadLibrary } from '../../src/cli/load.js';
import { parsePose, resolveFigure, type PoseSpec } from '../../packages/engine/src/model/index.js';
import { num, renderSvg } from '../../packages/engine/src/render/index.js';

/**
 * Math.sin and its relatives may differ in the last bit between processors, so
 * two machines solve the same pose to coordinates some 1e-17 apart. The drawing
 * must not notice.
 */
const NOISE = [0, 1e-17, -1e-17, 3e-17, -2e-17, 5e-17, -4e-17];

const otherMachine = (skeleton: Skeleton): Skeleton => {
  let next = 0;
  const shift = (v: number): number => v + (NOISE[next++ % NOISE.length] ?? 0);
  const point = ([x, y, z]: Vec3): Vec3 => [shift(x), shift(y), shift(z)];
  const bones = Object.fromEntries(
    Object.entries(skeleton.bones).map(([id, bone]) => {
      const [x, y, z, w] = bone.orientation;
      const orientation = [shift(x), shift(y), shift(z), shift(w)] as const;
      return [id, { ...bone, start: point(bone.start), end: point(bone.end), orientation }];
    }),
  ) as Skeleton['bones'];
  const landmarks = Object.fromEntries(
    Object.entries(skeleton.landmarks).map(([id, p]) => [id, point(p)]),
  ) as Skeleton['landmarks'];
  return { ...skeleton, bones, landmarks };
};

const library = await loadLibrary();

const bundled = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`No pose "${id}"`);
  return pose;
};

const POSES = ['tadasana', 'bakasana', 'astavakrasana', 'ardha-uttanasana'];
const CAMERAS: readonly CameraPresetId[] = ['front', 'back', 'side', 'top'];
const CASES = POSES.flatMap((id) => CAMERAS.map((camera) => [id, camera] as const));

describe('last-bit differences between machines', () => {
  test.each(CASES)('%s from the %s draws the same bytes', (id, camera) => {
    const pose = bundled(id);
    const skeleton = solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG);
    const here = renderSvg(pose, { camera, skeleton });
    expect(renderSvg(pose, { camera, skeleton: otherMachine(skeleton) })).toBe(here);
  });

  test('a coordinate exactly between two printed values prints the same from either side', () => {
    const edge = 300.0625;
    const lastBit = 2 ** -44;
    expect(num(edge - lastBit)).toBe(num(edge));
    expect(num(edge + lastBit)).toBe(num(edge));
    expect(num(-edge + lastBit)).toBe(num(-edge));
  });
});

describe('pictures that only the last bit used to decide', () => {
  const LYING = 'asanakit: 2\nid: t\nname: T\nfigure:\n  root:\n    pitch: -90\n';

  test('a head pointing straight at the camera stays upright', () => {
    const svg = renderSvg(parsePose(LYING, 't.pose.yaml'), { camera: 'front' });
    const head = /<path data-part="head"[^>]*>/.exec(svg)?.[0];
    expect(head).toBeDefined();
    expect(head).not.toContain('rotate(');
  });

  test('a trunk as deep as its collarbones is drawn over both, not over one', () => {
    const svg = renderSvg(bundled('supta-virasana'), { style: 'silhouette' });
    const order = [...svg.matchAll(/data-(?:bone|part)="(\w+)"/g)].map((m) => m[1]);
    expect(order.indexOf('clavicleL')).toBeLessThan(order.indexOf('torso'));
    expect(order.indexOf('clavicleR')).toBeLessThan(order.indexOf('torso'));
  });
});
