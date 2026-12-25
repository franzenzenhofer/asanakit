import { describe, expect, test } from 'vitest';
import { completePose, parsePose, solvePose } from '@franzenzenhofer/asanakit-engine';
import { exportGltf } from './node/index.js';
import { buildFigureScene } from './scene.js';

const SKELETON = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' }));

describe('props in every output', () => {
  const POSE_YAML = [
    'asanakit: 3',
    'kind: pose',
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
