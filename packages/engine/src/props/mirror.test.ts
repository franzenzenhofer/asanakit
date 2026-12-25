import { describe, expect, test } from 'vitest';
import type { Vec3 } from '../core/vec3.js';
import { completePose, mirrorPose, propSchema, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { boxFaces, type Primitive } from './primitives.js';
import { propShapes } from './registry.js';

type Props = NonNullable<PoseSpecInput['props']>;

/** Every prop, to one side of the middle and turned, so that none is its own mirror image. */
const ASKEW: Props = [
  { type: 'mat', at: [0.2, 0.1], yaw: 25 },
  { type: 'block', at: 'handTipL', rotation: 20 },
  { type: 'strap', from: 'handTipL', to: 'toeR', sag: 0.1 },
  { type: 'wall', at: [0.3, -0.6], yaw: 40 },
  { type: 'bolster', at: [0.3, -0.2], y: 0.1, yaw: 70 },
  { type: 'chair', at: [-0.4, 0.1], yaw: 110 },
  { type: 'blanket', at: [0.1, 0.3], y: 0.05, yaw: -35 },
];

/** Turns that lay a prop square to the room. At half a turn the number in the file stays. */
const SQUARE: Props = [0, 90, 180, -90, -180, 270].flatMap((yaw): Props => [
  { type: 'chair', at: [0.2, 0.1], yaw },
  { type: 'wall', at: [0.2, 0.1], yaw },
]);

/** The ground is round and lies in the middle of the room, so it is its own mirror image. */
const ROUND: Props = [{ type: 'ground', y: 0.1, width: 0.9 }];

const poseWith = (props: Props): PoseSpec => completePose({
  asanakit: 3, kind: 'pose', id: 't', name: 'T', props,
  figure: { root: { yaw: 15 }, joints: { upperArmL: { abduct: 70, flex: 20 }, spine: { twist: 20 } } },
});

const pointsOf = (shape: Primitive): readonly Vec3[] => {
  switch (shape.kind) {
    case 'box': return boxFaces(shape).flatMap((face) => face.corners);
    case 'cylinder': return [shape.from, shape.to];
    case 'polygon':
    case 'surface': return shape.corners;
    case 'polyline': return shape.points;
  }
};

const thickness = (shape: Primitive): number => ('radius' in shape ? shape.radius : 0);

/** Every shape of every prop, for the picture and for the 3D model. */
const shapesOf = (pose: PoseSpec): Primitive[] => pose.props.flatMap((prop) => {
  const { drawn, solid } = propShapes(prop, solvePose(pose));
  return [...drawn, ...solid];
});

const reflection = ([x, y, z]: Vec3): Vec3 => [-x, y, z];

const farthestFrom = (points: readonly Vec3[], others: readonly Vec3[]): number =>
  Math.max(...points.map(([x, y, z]) => Math.min(...others.map((other) => Math.hypot(x - other[0], y - other[1], z - other[2])))));

/** How far two sets of points are apart, whatever their order: a mirror image goes round the other way. */
const apart = (points: readonly Vec3[], others: readonly Vec3[]): number =>
  Math.max(farthestFrom(points, others), farthestFrom(others, points));

/** For each kind of tube or face the points it has in the room. The legs of a chair may change places. */
const cloudsOf = (shapes: readonly Primitive[]): Map<string, Vec3[]> => {
  const clouds = new Map<string, Vec3[]>();
  for (const shape of shapes) {
    const key = `${shape.kind} ${thickness(shape)}`;
    clouds.set(key, [...(clouds.get(key) ?? []), ...pointsOf(shape)]);
  }
  return clouds;
};

const distanceToReflection = (pose: PoseSpec, other: PoseSpec): number => {
  const [clouds, others] = [cloudsOf(shapesOf(pose)), cloudsOf(shapesOf(other))];
  expect([...others.keys()].sort()).toEqual([...clouds.keys()].sort());
  return Math.max(...[...clouds].map(([key, points]) => apart(points.map(reflection), others.get(key) ?? [])));
};

describe('the props of a mirrored pose', () => {
  test('are tested here with every type', () => {
    expect([...ROUND, ...ASKEW].map(({ type }) => type)).toEqual(propSchema.options.map((option) => option.shape.type.value));
  });

  test.each(ASKEW.map((prop) => [prop.type, prop] as const))('%s is the mirror image in the room', (_type, prop) => {
    const pose = poseWith([prop]);
    expect(distanceToReflection(pose, pose), 'the example is its own mirror image and proves nothing').toBeGreaterThan(0.01);
    expect(distanceToReflection(pose, mirrorPose(pose))).toBeLessThan(1e-9);
  });

  test.each([...ROUND, ...SQUARE].map((prop) => [JSON.stringify(prop), prop] as const))('%s is one too', (_text, prop) => {
    const pose = poseWith([prop]);
    expect(distanceToReflection(pose, mirrorPose(pose))).toBeLessThan(1e-9);
  });
});
