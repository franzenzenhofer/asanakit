import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** What the file of references says of each posture: one entry from its id to the next one. */
const referencesById = async (): Promise<ReadonlyMap<string, string>> => {
  const text = await readFile(new URL('../../docs/library/references.md', import.meta.url), 'utf8');
  const entries = text.split(/^- (?=`[a-z0-9-]+` \|)/m).slice(1).map((entry) => entry.split(/\n(?! {2})/)[0] ?? '');
  return new Map(entries.map((entry) => [entry.slice(1, entry.indexOf('`', 1)), entry]));
};

const references = await referencesById();
const poses = [...bundledLibrary().poses.values()];

/** Every web page, page number and plate a review names. */
const namedIn = (reference: string): string[] => [
  ...[...reference.matchAll(/https?:\/\/[^\s,;)]+/g)].map(([url]) => url.replace(/\.$/, '')),
  ...[...reference.matchAll(/(?:p\.|page|plate) (\d+)/g)].map(([, number = '']) => number),
];

describe.each(poses.map((pose) => [pose.id, pose] as const))('the review of %s', (id, { review }) => {
  const entry = references.get(id) ?? '';

  test('is there, with a day and a reference', () => {
    expect(review?.status).toBe('reviewed');
    expect(review?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(review?.reference).toBeTruthy();
  });

  test('names nothing that docs/library/references.md does not name for this posture', () => {
    const named = namedIn(review?.reference ?? '');
    expect(named, 'a page on the web, or a page or plate of a book').not.toEqual([]);
    expect(named.filter((source) => !entry.includes(source))).toEqual([]);
  });

  test('says what is our inference and what no source confirms, exactly where the references say so', () => {
    const reference = review?.reference ?? '';
    expect(reference.includes('Our inference is'), 'inference').toBe(entry.includes('*Inference:*'));
    expect(reference.includes('not confirmed'), 'not confirmed').toBe(/\b(is|are) not confirmed/.test(entry));
  });
});
