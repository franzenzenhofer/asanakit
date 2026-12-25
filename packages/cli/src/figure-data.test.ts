import { expect, test } from 'vitest';
import { BONE_IDS, completePose, LANDMARK_IDS, solvePose } from '@franzenzenhofer/asanakit-engine';
import { keypointsOf, landmarksOf } from './figure-data.js';

const pose = completePose({ asanakit: 3, kind: 'pose', id: 'tree', name: 'Tree' });
const skeleton = solvePose(pose);

test('landmarks: every bone and every named point, and of a bone only what somebody can use', () => {
  const data = landmarksOf(pose, skeleton) as { bones: Record<string, object>; landmarks: object };
  expect(Object.keys(data)).toEqual(['pose', 'height', 'bounds', 'landmarks', 'bones']);
  expect(Object.keys(data.bones).sort()).toEqual([...BONE_IDS].sort());
  expect(Object.keys(data.landmarks).sort()).toEqual([...LANDMARK_IDS].sort());
  for (const bone of Object.values(data.bones)) expect(Object.keys(bone)).toEqual(['start', 'end', 'orientation', 'length']);
});

test('keypoints: the pose they belong to, and then the set', () => {
  const data = keypointsOf(pose, skeleton, { format: 'coco17', normalize: true });
  expect(Object.keys(data)).toEqual(['pose', 'name', 'format', 'space', 'edges', 'keypoints']);
  expect(data).toMatchObject({ pose: 'tree', name: 'Tree', format: 'coco17', space: 'normalized' });
});
