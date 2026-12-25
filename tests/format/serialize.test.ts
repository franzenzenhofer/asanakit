import { describe, expect, it } from 'vitest';
import {
  LANDMARK_IDS,
  parsePose,
  parseSequence,
  parseSheet,
  serializePose,
  serializeSequence,
  serializeSheet,
  solvePose,
  type PoseSpec,
  type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const library = bundledLibrary();
const poses = [...library.poses.values()];
const sequences = [...library.sequences.values()];

/** Every sequence as a sheet that carries all bundled poses. */
const sheets = sequences.map(({ id, name, sections }) =>
  parseSheet(JSON.stringify({ asanakit: 3, kind: 'sheet', id, name, sections, poses } satisfies SheetSpecInput)));

/** One kind of document: its bundled examples, and how it is written and read. */
const roundTrips = <T extends { readonly id: string }>(
  documents: readonly T[], serialize: (document: T) => string, parse: (text: string) => T,
): void => {
  expect(documents.length).toBeGreaterThan(0);
  for (const document of documents) {
    const text = serialize(document);
    expect(parse(text), document.id).toEqual(document);
    expect(serialize(parse(text)), document.id).toBe(text);
  }
};

/** Angles with more digits than a file keeps, as a drag in the editor leaves them. */
const nudged = (pose: PoseSpec): PoseSpec => {
  const world = Object.fromEntries(Object.entries(pose.figure.world).map(([bone, direction]) =>
    [bone, Math.abs(direction.elevation) >= 89 ? direction : { ...direction, elevation: direction.elevation + Math.PI / 10 }]));
  return { ...pose, figure: { ...pose.figure, world } };
};

const moved = (before: PoseSpec, after: PoseSpec): number => {
  const [a, b] = [solvePose(before).landmarks, solvePose(after).landmarks];
  return Math.max(...LANDMARK_IDS.map((id) => Math.hypot(...a[id].map((value, axis) => value - (b[id][axis] ?? 0)))));
};

describe('writing and reading every bundled document', () => {
  it('keeps every pose', () => roundTrips(poses, serializePose, parsePose));
  it('keeps every sequence', () => roundTrips(sequences, serializeSequence, parseSequence));
  it('keeps sheets that carry all poses', () => roundTrips(sheets, serializeSheet, parseSheet));

  it('moves no landmark', () => {
    expect(poses.filter((pose) => moved(pose, parsePose(serializePose(pose))) !== 0).map((pose) => pose.id)).toEqual([]);
  });

  it('moves no landmark by more than a ten-millionth of the body when digits are cut', () => {
    const edited = poses.map(nudged);
    expect(Math.max(...edited.map((pose) => moved(pose, parsePose(serializePose(pose)))))).toBeLessThan(1e-7);
  });
});
