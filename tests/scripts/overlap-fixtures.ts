import { parsePose, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';

type Joints = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** A standing figure with these joints moved, and the whole of it tipped forward by some degrees. */
export const poseFixture = (joints: Joints, pitch = 0): Skeleton =>
  solvePose(parsePose(JSON.stringify({ asanakit: 4, kind: 'pose', id: 'fixture', name: 'Fixture', figure: { root: { pitch }, joints } }), 'fixture'));
