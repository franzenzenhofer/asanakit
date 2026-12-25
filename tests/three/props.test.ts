import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG, type KinematicPose, parsePose, solveSkeleton } from '@franzenzenhofer/asanakit-engine';
import { exportGltf } from '../../src/export3d/index.js';
import { buildFigureScene } from '../../src/three/index.js';

const POSE: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: {},
  world: {},
  grounded: true,
};

const SKELETON = solveSkeleton(POSE, DEFAULT_RIG);

describe('props in every output', () => {
  const POSE_YAML = [
    'asanakit: 2',
    'id: t',
    'name: T',
    'props:',
    '  - type: mat',
    '    yaw: 90',
  ].join('\n');

  test('the three.js scene carries the prop meshes', () => {
    const pose = parsePose(POSE_YAML, 't.pose.yaml');
    const scene = buildFigureScene(SKELETON, { props: pose.props });
    expect(scene.children.map((c) => c.name)).toContain('prop:mat');
  });

  test('the GLB export carries the prop meshes', async () => {
    const pose = parsePose(POSE_YAML, 't.pose.yaml');
    const gltf = JSON.parse(await exportGltf(SKELETON, { props: pose.props })) as { nodes?: { name?: string }[] };
    expect((gltf.nodes ?? []).map((n) => n.name)).toContain('prop:mat');
  });
});
