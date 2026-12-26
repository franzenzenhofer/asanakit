import { contentHash, parsePose, parseAuthoredSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, poseText, variationText } from '../../tests/store-documents.js';
import { libraryAsana, libraryPose, libraryPoses } from './library.js';
import { listBundled, listOwn, type ListedAsana } from './pick-list.js';
import { suggestSwaps } from './swap-list.js';

const library = libraryPoses().map(listBundled);
const TREE = libraryPose('vrksasana');
if (TREE === undefined) throw new Error('no Tree Pose');
const HASH = await libraryHash('vrksasana');

const lowTree = (id: string): string => variationText(id, id, { base: 'vrksasana', hash: HASH });

const own = async (text: string, base?: string): Promise<ListedAsana> =>
  listOwn({ text, hash: await contentHash(parsePose(base ?? text)), ...(base === undefined ? {} : { base }) });

const LOW = await own(lowTree('low'), libraryAsana('vrksasana')?.text);
const WIDE = await own(lowTree('wide'), libraryAsana('vrksasana')?.text);
const ALONE = await own(poseText('alone', 'Alone'));

const sheetWith = (entry: string, id: string): SheetSpecInput =>
  parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, sections: [{ name: A, steps: [{ pose: ${id} }] }], poses: [${entry}] }`);

const PLACE = { section: 0, step: 0 };
const PIN = sheetWith(`{ id: vrksasana, hash: '${HASH}' }`, 'vrksasana');

const idsOf = (picks: readonly { readonly pose: { readonly id: string } }[]): string[] => picks.map(({ pose: { id } }) => id);

describe('what is offered in the place of an asana', () => {
  it('is its variations, and then its family without them and without itself', () => {
    const { variations, family } = suggestSwaps({ sheet: PIN, place: PLACE, pose: TREE.pose }, { own: [LOW, ALONE], library });
    expect(idsOf(variations)).toEqual(['low']);
    const standing = libraryPoses().filter(({ pose }) => pose.family === 'standing' && pose.id !== 'vrksasana').map(({ pose: { id } }) => id);
    expect(idsOf(family)).toEqual(standing);
  });

  it('is, for a variation that only the sheet has, the asana it was made from and the others of that', () => {
    const inside = sheetWith(`{ id: here, name: Here, extends: { id: vrksasana, hash: '${HASH}' }, figure: { joints: { shinL: 10 } } }`, 'here');
    const { variations, family } = suggestSwaps({ sheet: inside, place: PLACE, pose: TREE.pose }, { own: [LOW, WIDE], library });
    expect(idsOf(variations)).toEqual(['vrksasana', 'low', 'wide']);
    expect(idsOf(family)).not.toContain('vrksasana');
  });

  it('is, for an own variation, its base and the others of that', () => {
    const inside = sheetWith(`{ id: low, name: Low, extends: { id: vrksasana, hash: '${HASH}' }, figure: { joints: { shinL: 10 } } }`, 'low');
    expect(idsOf(suggestSwaps({ sheet: inside, place: PLACE, pose: TREE.pose }, { own: [LOW, WIDE], library }).variations)).toEqual(['vrksasana', 'wide']);
  });

  it('has the asanas of the teacher first in the family', async () => {
    const mine = await own(poseText('mine', 'Mine').replace('name: Mine', 'name: Mine\nfamily: standing'));
    expect(idsOf(suggestSwaps({ sheet: PIN, place: PLACE, pose: TREE.pose }, { own: [mine], library }).family)[0]).toBe('mine');
  });

  it('is found by the id when nobody has the drawing that the sheet means', () => {
    const { variations, family } = suggestSwaps({ sheet: PIN, place: PLACE, pose: undefined }, { own: [LOW], library });
    expect(idsOf(variations)).toEqual(['low']);
    expect(family.length).toBeGreaterThan(5);
  });

  it('is found by the id, too, when the sheet names an asana and does not list it', () => {
    const { poses, ...bare } = PIN;
    expect(poses).toHaveLength(1);
    expect(idsOf(suggestSwaps({ sheet: bare, place: PLACE, pose: undefined }, { own: [LOW], library }).variations)).toEqual(['low']);
  });

  it('is nothing for an asana without a family that stands alone, and for one that nobody knows', () => {
    const nothing = { variations: [], family: [] };
    const alone = sheetWith('{ id: alone, name: Alone, figure: {} }', 'alone');
    expect(suggestSwaps({ sheet: alone, place: PLACE, pose: ALONE.asana.pose }, { own: [ALONE], library })).toEqual(nothing);
    expect(suggestSwaps({ sheet: sheetWith(`{ id: gone, hash: '${HASH}' }`, 'gone'), place: PLACE, pose: undefined }, { own: [ALONE], library })).toEqual(nothing);
  });
});
