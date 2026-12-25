import { describe, expect, test } from 'vitest';
import { completePose, placesIn, type PoseSpec } from '../format/index.js';
import { poseFinder } from '../sheet/index.js';
import { counterposeProblems } from './counterposes.js';

const poseWith = (id: string, counterposes: string[] = []): PoseSpec =>
  completePose({ asanakit: 3, kind: 'pose', id, name: id, counterposes });

const shelf = (...poses: PoseSpec[]): ReadonlyMap<string, PoseSpec> => new Map(poses.map((pose) => [pose.id, pose]));

describe('counterposeProblems', () => {
  test('finds nothing when every counterpose is a pose, wherever it comes from', () => {
    const find = poseFinder([], { own: shelf(poseWith('mine')), library: shelf(poseWith('corpse')) });
    expect(counterposeProblems(poseWith('bridge', ['mine', 'corpse']), find)).toEqual([]);
    expect(counterposeProblems(poseWith('bridge'), find)).toEqual([]);
  });

  test('names each one that is none, with the way to it', () => {
    const find = poseFinder([], { library: shelf(poseWith('corpse')) });
    expect(counterposeProblems(poseWith('bridge', ['gone', 'corpse', 'lost']), find)).toEqual([
      { code: 'unknown-counterpose', pose: 'gone', path: ['counterposes', 0], message: 'counterposes.0: no pose of the library in use has the id "gone"' },
      { code: 'unknown-counterpose', pose: 'lost', path: ['counterposes', 2], message: 'counterposes.2: no pose of the library in use has the id "lost"' },
    ]);
  });

  test('gives the line when it is told how to find it', () => {
    const text = 'asanakit: 3\nkind: pose\nid: bridge\nname: Bridge\ncounterposes:\n  - gone\n';
    expect(counterposeProblems(poseWith('bridge', ['gone']), poseFinder([], {}), placesIn(text)))
      .toMatchObject([{ line: 6, column: 5, message: 'counterposes.0 (line 6): no pose of the library in use has the id "gone"' }]);
  });
});
