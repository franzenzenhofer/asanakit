import { describe, expect, test } from 'vitest';
import {
  type CameraPresetId,
  parsePose,
  type PoseSpec,
  renderSvg,
  type Skeleton,
  solvePose,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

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

const library = bundledLibrary();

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
    const skeleton = solvePose(pose);
    const here = renderSvg(pose, { camera, skeleton });
    expect(renderSvg(pose, { camera, skeleton: otherMachine(skeleton) })).toBe(here);
  });
});

describe('pictures that only the last bit used to decide', () => {
  const LYING = 'asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  root:\n    pitch: -90\n';

  test('a head pointing straight at the camera is the same oval on every machine', () => {
    const pose = parsePose(LYING, 't.pose.yaml');
    const skeleton = solvePose(pose);
    const headOf = (solved: Skeleton): string | undefined =>
      /<g data-bone="head">[^]*?<\/g>/.exec(renderSvg(pose, { camera: 'front', skeleton: solved }))?.[0];
    expect(headOf(skeleton)).toContain('data-part="head"');
    expect(headOf(otherMachine(skeleton))).toBe(headOf(skeleton));
  });

  test.each(['ardha-matsyendrasana', 'supta-virasana', 'urdhva-dhanurasana', 'savasana'])('the trunk of %s has the same outline on every machine', (id) => {
    const pose = bundled(id);
    const skeleton = solvePose(pose);
    for (const camera of CAMERAS) {
      const drawn = (solved: Skeleton): string => renderSvg(pose, { style: 'silhouette', camera, skeleton: solved });
      expect(drawn(otherMachine(skeleton))).toBe(drawn(skeleton));
    }
  });
});
