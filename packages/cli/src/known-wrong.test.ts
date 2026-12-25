import { completePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { expect, test } from 'vitest';
import { knownWrong } from './known-wrong.js';
import { bundledLibrary } from './load.js';

const pose = (id: string): PoseSpec => completePose({ asanakit: 3, kind: 'pose', id, name: id });

test('gives the poses of the bundled library that the list names', () => {
  const { poses } = bundledLibrary();
  const listed = knownWrong(poses);
  expect(listed.size).toBeGreaterThan(0);
  expect([...listed].filter((one) => poses.get(one.id) !== one)).toEqual([]);
});

test('an id on the list that is no pose is an error that names it', () => {
  const tree = pose('tree');
  expect(knownWrong(new Map([['tree', tree]]), ['tree'])).toEqual(new Set([tree]));
  expect(() => knownWrong(new Map([['tree', tree]]), ['gone', 'tree', 'lost'])).toThrow(
    'poses/known-wrong.json names no pose of the bundled library with "gone", "lost"',
  );
});
