/** The head of a line figure hides what is behind it and nothing else, in every pose: looked for in the finished pictures. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type LandmarkId, type PoseSpec, projectLandmarks, renderSvg, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { foundIn } from './breathe.js';
import { pathContours, type Point, windingAt } from './path-points.js';

const poses = [...bundledLibrary().poses.values()];
const VIEWS: readonly (CameraInput | 'own')[] = ['own', 'front', 'back', 'left', 'right', 'three-quarter', 'top'];
const LIMBS: readonly (readonly [bone: string, from: LandmarkId, to: LandmarkId])[] = (['L', 'R'] as const).flatMap((side) => [
  [`upperArm${side}`, `shoulder${side}`, `elbow${side}`], [`forearm${side}`, `elbow${side}`, `wrist${side}`],
  [`thigh${side}`, `hipJoint${side}`, `knee${side}`], [`shin${side}`, `knee${side}`, `ankle${side}`],
] as const);

interface Crossing {
  readonly bone: string;
  /** Nearer to the camera than the middle of the head where it crosses it, in statures. */
  readonly ahead: number;
  readonly isPaintedLater: boolean;
}

const crossingsIn = (pose: PoseSpec, view: CameraInput | 'own', style: StyleId): Crossing[] => {
  const options = { style, camera: view === 'own' ? pose.camera : view, width: 600, height: 600 } as const;
  const bare = { ...pose, props: [], annotations: [] };
  const svg = renderSvg(bare, options);
  const order = [...svg.matchAll(/data-bone="(\w+)"/g)].map(([, bone]) => bone);
  const head = pathContours(/data-part="head" d="([^"]+)"/.exec(svg)?.[1] ?? '');
  const places = projectLandmarks(bare, options);
  return LIMBS.flatMap(([bone, from, to]) => {
    const [a, b] = [places[from], places[to]];
    const inside = Array.from({ length: 101 }, (_, i) => i / 100)
      .filter((t) => windingAt(head, [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t] satisfies Point) !== 0);
    // A line that only grazes the outline crosses nothing.
    if (inside.length < 10) return [];
    const middle = ((inside[0] as number) + (inside.at(-1) as number)) / 2;
    return [{ bone, ahead: a.depth + (b.depth - a.depth) * middle - places.headCenter.depth, isPaintedLater: order.indexOf(bone) > order.indexOf('head') }];
  });
};

describe.each(['stick', 'blueprint'] as const)('in style %s', (style) => {
  test.each(VIEWS)('a limb goes down before the head where it is behind it, and after it where it is in front, seen from %j', async (view) => {
    const isWrong = ({ ahead, isPaintedLater }: Crossing): boolean => Math.abs(ahead) > 0.002 && ahead > 0 !== isPaintedLater;
    expect((await foundIn(poses, (pose) => crossingsIn(pose, view, style).some(isWrong))).map(({ id }) => id)).toEqual([]);
  });
});

/** Each from the camera that shows it, whatever camera the pose has. */
test.each<[id: string, bone: string, CameraInput]>([
  ['baddha-virabhadrasana', 'shinR', 'side'], ['uttana-shishosana', 'upperArmR', 'side'],
  ['urdhva-padmasana', 'upperArmR', { azimuth: -60, elevation: 30 }], ['balasana', 'upperArmR', 'side'],
])('%s: the outline of the head makes way for the %s in front of it, seen from %j', (id, bone, camera) => {
  const pose = poses.find((one) => one.id === id) as PoseSpec;
  expect(crossingsIn(pose, camera, 'stick').find((crossing) => crossing.bone === bone)?.isPaintedLater).toBe(true);
  expect(/data-part="head-rim" d="([^"]+)"/.exec(renderSvg(pose, { camera }))?.[1]?.split('M').length).toBeGreaterThan(2);
});

test('camatkarasana: the supporting arm is behind the head, so the head hides it and stays whole', () => {
  const pose = poses.find(({ id }) => id === 'camatkarasana') as PoseSpec;
  expect(crossingsIn(pose, 'side', 'stick').map(({ isPaintedLater }) => isPaintedLater)).toEqual([false]);
  expect(/data-part="head-rim" d="([^"]+)"/.exec(renderSvg(pose, { camera: 'side' }))?.[1]?.split('M')).toHaveLength(2);
});
