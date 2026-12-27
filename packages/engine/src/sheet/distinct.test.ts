import { expect, test } from 'vitest';
import { completeSheet, mirrorPose, parseAuthoredSheet, parsePose } from '../format/index.js';
import { distinctPoses, expandSheet } from './index.js';

const poseNamed = (id: string, rest = '') => parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: Name of ${id}\n${rest}`);
const lunge = poseNamed('lunge', 'shows: left\nfigure: { joints: { thighL: 90 } }\n');
const tree = poseNamed('tree');

const posesOf = (steps: string) =>
  distinctPoses(expandSheet(completeSheet({
    ...parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, sections: [{ name: A, steps: [${steps}] }], poses: [{ id: lunge }, { id: tree }] }`),
    poses: [lunge, tree],
  })));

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

test('a pose that is called like the side of another one is there too, under its own id', () => {
  const poses = [poseNamed('lunge', 'shows: left\n'), poseNamed('lunge-left'), poseNamed('lunge-left-2')];
  const listed = (key: string): string => poses.map(({ id }) => `{ ${key}: ${id} }`).join(', ');
  const written = `{ asanakit: 3, kind: sheet, id: s, name: S, sections: [{ name: A, steps: [${listed('pose')}] }], poses: [${listed('id')}] }`;
  const sheet = completeSheet({ ...parseAuthoredSheet(written), poses });
  expect(distinctPoses(expandSheet(sheet)).map(({ id, name }) => [id, name])).toEqual([
    ['lunge-left-3', 'Name of lunge'], ['lunge-left', 'Name of lunge-left'], ['lunge-left-2', 'Name of lunge-left-2'],
  ]);
});
