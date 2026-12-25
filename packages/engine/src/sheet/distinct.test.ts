import { expect, test } from 'vitest';
import { mirrorPose, parsePose, parseSequence } from '../format/index.js';
import { distinctPoses, expandSequence } from './index.js';

const poseNamed = (id: string, rest = '') => parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: Name of ${id}\n${rest}`);
const lunge = poseNamed('lunge', 'shows: left\nfigure: { joints: { thighL: 90 } }\n');
const tree = poseNamed('tree');
const library = new Map([lunge, tree].map((pose) => [pose.id, pose]));

const posesOf = (steps: string) =>
  distinctPoses(expandSequence(
    parseSequence(`asanakit: 3\nkind: sequence\nid: s\nname: S\nsections: [{ name: A, steps: [${steps}] }]\n`),
    { library },
  ));

test('a pose that comes again is there once, where it came first', () => {
  expect(posesOf('{ pose: tree }, { pose: lunge }, { pose: tree }').map(({ id }) => id)).toEqual(['tree', 'lunge-left']);
});

test('each side is a pose of its own, with an id of its own', () => {
  const poses = posesOf('{ pose: lunge, side: both }, { pose: lunge, side: right }, { pose: lunge, side: left }');
  expect(poses).toMatchObject([{ ...mirrorPose(lunge), id: 'lunge-right' }, { ...lunge, id: 'lunge-left' }]);
});

test('a pose has the name its first step gives it', () => {
  expect(posesOf('{ pose: tree, label: First }, { pose: tree, label: Second }').map(({ name }) => name)).toEqual(['First']);
});
