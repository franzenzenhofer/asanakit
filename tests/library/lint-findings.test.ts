import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type AngleData, type Issue, ROM, validatePose } from '@franzenzenhofer/asanakit-engine';

/** The one list of what lint finds in the bundled poses. The pose fixes of epic E6 empty it. */
const LIST = new URL('../../docs/roadmap/E6-lint-findings.md', import.meta.url);

const HEAD = /^\|( Pose |-)/;

/** The range of the joint; for the neck that of its two bones together, as lint measures it. */
const rangeOf = ({ code }: Issue, { bone, channel }: AngleData): string => {
  const bones = code.startsWith('cervical-') ? (['neck', 'head'] as const) : [bone];
  const sum = (end: 'min' | 'max'): number => bones.reduce((total, id) => total + (ROM[id][channel]?.[end] ?? 0), 0);
  return `${sum('min')} to ${sum('max')}`;
};

const rowOf = (pose: string, issue: Issue): string => {
  if (!('channel' in issue)) return `| ${pose} | ${issue.code} |`;
  return `| ${pose} | ${issue.bone} | ${issue.channel} | ${Math.round(issue.measured)} | ${rangeOf(issue, issue)} |`;
};

/** A false claim has its own list, which claims.test.ts compares. */
const isOfTheBody = ({ code }: Issue): boolean => !code.startsWith('expect-');

test('lint finds in the bundled poses exactly what docs/roadmap/E6-lint-findings.md lists', async () => {
  const listed = (await readFile(LIST, 'utf8')).split('\n').filter((line) => line.startsWith('|') && !HEAD.test(line));
  const found = [...bundledLibrary().poses.values()].flatMap((pose) => validatePose(pose).filter(isOfTheBody).map((issue) => rowOf(pose.id, issue)));
  expect({
    'found but not listed: repair the pose': found.filter((row) => !listed.includes(row)),
    'listed but not found: take the line out': listed.filter((row) => !found.includes(row)),
  }).toEqual({ 'found but not listed: repair the pose': [], 'listed but not found: take the line out': [] });
  expect(new Set(listed).size, 'no line is there twice').toBe(listed.length);
});
