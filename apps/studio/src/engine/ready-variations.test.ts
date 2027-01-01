import { contentHash, parseAuthoredPose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledText } from '../../tests/store-documents.js';
import { hasSides, looksLike, readyVariations, takeVariation } from './ready-variations.js';
import type { Related } from './variations.js';
import { completePose, writeWork } from './work.js';

const TREE = parseAuthoredPose(bundledText('vrksasana'));
const own = (more: Partial<PoseSpecInput>): PoseSpecInput => ({ ...TREE, review: undefined, id: 'mine', name: 'Mine', ...more });

const LOW = own({ id: 'low', name: 'Low foot', cues: ['Foot at the ankle'], figure: { ...TREE.figure, joints: { ...TREE.figure?.joints, spine: 5 } } });
const WALL = own({ id: 'wall', name: 'At the wall', props: [{ type: 'wall' }] });

const related = (pose: PoseSpecInput, baseId?: string): Related => ({ id: pose.id, baseId, view: { pose: completePose(pose) }, origin: 'made-here' });
const SHELF = [related(LOW, 'vrksasana'), related(WALL, 'vrksasana'), related(own({}), 'vrksasana'), related(own({ id: 'boat' }))];

const known = [TREE, LOW, WALL].map(completePose);
const take = (pose: PoseSpecInput, from: PoseSpecInput): PoseSpecInput => takeVariation(pose, completePose(from), known);

describe('the ready variations of an open asana', () => {
  it('are its original and the others that were made from it, without itself', () => {
    const ready = readyVariations({ id: 'mine', base: TREE, own: SHELF });
    expect(ready.map(({ id }) => id)).toEqual(['vrksasana', 'low', 'wall']);
    expect(ready[0]).toMatchObject({ isOriginal: true, view: { pose: { name: TREE.name } } });
  });

  it('have the original that the variation was made from, and not the one of the same name that somebody has now', () => {
    const [original] = readyVariations({ id: 'mine', base: { ...TREE, name: 'Tree of last year' }, own: SHELF });
    expect(original?.view.pose.name).toBe('Tree of last year');
  });

  it('of one that stands alone are those that are made from it', () => {
    expect(readyVariations({ id: 'vrksasana', base: undefined, own: SHELF }).map(({ id }) => id)).toEqual(['low', 'wall', 'mine']);
    expect(readyVariations({ id: 'boat', base: undefined, own: SHELF })).toEqual([]);
  });
});

describe('taking a variation', () => {
  it('gives its figure, props and words, under the id, the name and the history of the open asana', () => {
    const mine = own({ by: 'Ada', updated: '2026-12-26' });
    const taken = take(mine, LOW);
    expect(taken).toMatchObject({ id: 'mine', name: 'Mine', by: 'Ada', updated: '2026-12-26', cues: ['Foot at the ankle'], figure: { joints: { spine: 5 } } });
    expect(taken.review).toBeUndefined();
  });

  it('leaves nothing of the one before it', () => {
    const taken = take(take(own({}), LOW), WALL);
    expect(taken.cues).toEqual(TREE.cues);
    expect(taken.figure?.joints?.spine).toEqual(completePose(TREE).figure.joints.spine);
    expect(taken.props).toHaveLength(1);
  });

  it('keeps what the teacher wrote, which none of them says', () => {
    const taken = take(own({ cues: ['My own words'], breath: undefined }), LOW);
    expect(taken.cues).toEqual(['My own words']);
    expect(taken.breath).toBeUndefined();
    expect(taken.figure?.joints?.spine).toEqual(5);
  });

  it('of the original leaves nothing to be stored but the name', async () => {
    const hash = await contentHash(TREE);
    const base = { text: bundledText('vrksasana'), pose: TREE, hash, named: { id: 'vrksasana', hash } };
    const back = take(take(own({}), LOW), TREE);
    expect(writeWork(back, base)).toBe(`asanakit: 4\nkind: pose\nid: mine\nname: Mine\nextends:\n  id: vrksasana\n  hash: ${base.hash}\n`);
  });

  it('keeps the keys of other programs with their owner', () => {
    const mine = { ...own({}), 'x-mine': 1 } as PoseSpecInput;
    expect(take(mine, { ...LOW, 'x-theirs': 2 } as PoseSpecInput)).toMatchObject({ 'x-mine': 1 });
    expect(take(mine, { ...LOW, 'x-theirs': 2 } as PoseSpecInput)).not.toHaveProperty('x-theirs');
  });
});

it('one is marked as shown when the figure is the same, whatever the words are', () => {
  const mine = own({ cues: ['My own words'], difficulty: 5 });
  expect(looksLike(completePose(mine), completePose(TREE))).toBe(true);
  expect(looksLike(completePose(own({ expect: [] })), completePose(TREE))).toBe(true);
  expect(looksLike(completePose(mine), completePose(LOW))).toBe(false);
  expect(looksLike(completePose(mine), completePose(WALL))).toBe(false);
});

it('an asana has two sides when its figure is not its own mirror image', () => {
  expect(hasSides(TREE)).toBe(true);
  expect(hasSides(parseAuthoredPose(bundledText('tadasana')))).toBe(false);
});
