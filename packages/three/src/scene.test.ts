import { Box3, type CapsuleGeometry, type Mesh, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { BONE_RADII, DEFAULT_RIG, HEAD_RADII, headFrame, type KinematicPose, type LimbId, solveSkeleton } from '@franzenzenhofer/asanakit-engine';
import { buildFigureScene } from './scene.js';

const NEUTRAL: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: {},
  world: {},
  grounded: true,
};

const BENT = solveSkeleton({ ...NEUTRAL, joints: { upperArmL: { abduct: 90 }, shinR: 45 } }, DEFAULT_RIG);

describe('buildFigureScene', () => {
  test('builds one named mesh per bone plus the joints', () => {
    const scene = buildFigureScene(BENT);
    const names = scene.children.map((c) => c.name);
    expect(names).toContain('bone:thighL');
    expect(names).toContain('bone:head');
    expect(names).toContain('joint:kneeL');
    // 20 capsules + head + 20 joint spheres.
    expect(names.filter((n) => n.startsWith('bone:'))).toHaveLength(21);
  });

  test('keeps the figure in solver space: y-up, feet on the floor, ~1 tall', () => {
    const scene = buildFigureScene(BENT);
    const head = scene.children.find((c) => c.name === 'bone:head');
    expect(head?.position.y).toBeGreaterThan(0.8);
    expect(head?.position.y).toBeLessThan(1.1);
  });

  test('paints engaged and stretched muscles on their bones', () => {
    const scene = buildFigureScene(BENT, { engaged: ['quadriceps'], stretched: ['biceps'] });
    const thigh = scene.children.find((c) => c.name === 'bone:thighL');
    const arm = scene.children.find((c) => c.name === 'bone:upperArmL');
    const spine = scene.children.find((c) => c.name === 'bone:spine');
    const color = (o: unknown): string =>
      `#${((o as { material: { color: { getHexString: () => string } } }).material.color.getHexString())}`;
    expect(color(thigh)).not.toBe(color(spine));
    expect(color(arm)).not.toBe(color(spine));
    expect(color(thigh)).not.toBe(color(arm));
  });
});

describe('the figure has the measures of the engine', () => {
  const DOUBLE = solveSkeleton({ ...NEUTRAL, root: { ...NEUTRAL.root, scale: 2 } }, DEFAULT_RIG);
  const parts = buildFigureScene(DOUBLE).children;

  test('every limb is as thick as the table says', () => {
    for (const [id, radius] of Object.entries(BONE_RADII) as [LimbId, number][]) {
      const limb = parts.find((c) => c.name === `bone:${id}`) as Mesh<CapsuleGeometry>;
      expect(limb.geometry.parameters.radius, id).toBeCloseTo(2 * radius, 9);
    }
  });

  test('the skull is the ellipsoid of the table', () => {
    const skull = parts.find((c) => c.name === 'bone:head')?.children.find((c) => c.name === 'head:skull') as Mesh;
    const size = new Box3().setFromObject(skull, true).getSize(new Vector3());
    // A sphere made of flat faces is a little narrower than the round one.
    expect(size.x).toBeCloseTo(4 * HEAD_RADII.side, 2);
    expect(size.y).toBeCloseTo(4 * HEAD_RADII.up, 2);
    expect(size.z).toBeCloseTo(4 * HEAD_RADII.front, 2);
  });
});

describe('the 3D head agrees with the drawing', () => {
  test('the skull carries the head bone orientation, so its yaw is not arbitrary', () => {
    const skeleton = solveSkeleton({ ...NEUTRAL, joints: { head: { twist: 40 } } }, DEFAULT_RIG);
    const head = buildFigureScene(skeleton).children.find((c) => c.name === 'bone:head');
    const [x, y, z, w] = skeleton.bones.head.orientation;
    expect(head?.quaternion.x).toBeCloseTo(x, 8);
    expect(head?.quaternion.y).toBeCloseTo(y, 8);
    expect(head?.quaternion.z).toBeCloseTo(z, 8);
    expect(head?.quaternion.w).toBeCloseTo(w, 8);
  });

  test('it wears a nose and an occiput, and the nose is in front of the face', () => {
    const skeleton = solveSkeleton(NEUTRAL, DEFAULT_RIG);
    const head = buildFigureScene(skeleton).children.find((c) => c.name === 'bone:head');
    const names = head?.children.map((c) => c.name) ?? [];
    expect(names).toEqual(['head:skull', 'head:occiput', 'head:nose']);

    const nose = head?.children.find((c) => c.name === 'head:nose');
    expect(nose?.position.z).toBeGreaterThan(0); // local +z is the face
  });

  test('the nose in the scene is the nose in core/head.ts - one definition', () => {
    const skeleton = solveSkeleton({ ...NEUTRAL, joints: { head: { twist: 25 } } }, DEFAULT_RIG);
    const scene = buildFigureScene(skeleton);
    scene.updateMatrixWorld(true);
    const nose = scene.children
      .find((c) => c.name === 'bone:head')
      ?.children.find((c) => c.name === 'head:nose');
    const world = nose?.getWorldPosition(new Vector3()) as Vector3;

    // The mesh sits a little inside the nose tip so it reads as a bump, not a
    // spike - but on exactly the same ray out of exactly the same head centre.
    const frame = headFrame(skeleton);
    const centre = new Vector3(...frame.centre);
    const toMesh = world.clone().sub(centre).normalize();
    const toNose = new Vector3(...frame.nose).sub(centre).normalize();
    expect(toMesh.dot(toNose)).toBeCloseTo(1, 6);
  });
});
