import { describe, expect, it } from 'vitest';
import {
  contentHash, parseAnyPose, parsePose, parseSheet, type AnyPose, type ContentHash, type PoseSpec, type SheetSpec,
} from '../format/index.js';
import { missingVersions, outdatedPins, packSheet, resolveSheet, setPins, type PoseLibrary } from './index.js';

const NOBODY: ContentHash = `sha256:${'0'.repeat(64)}`;

const poseOf = (fields: string): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, ${fields} }`);

const TREE = poseOf('id: tree, name: Tree, figure: { joints: { shinL: 60 } }');
const NEW_TREE = poseOf('id: tree, name: Tree, figure: { joints: { shinL: 75 } }');
const PALM = poseOf('id: palm, name: Palm');

const [treeHash, newTreeHash, palmHash] = await Promise.all([TREE, NEW_TREE, PALM].map((pose) => contentHash(pose))) as [ContentHash, ContentHash, ContentHash];

const libraryOf = (poses: readonly PoseSpec[], versions: readonly PoseSpec[] = []): PoseLibrary => {
  const byId = new Map(poses.map((pose) => [pose.id, pose]));
  return { poses: byId, posesAsWritten: new Map<string, AnyPose>(byId), versions };
};

const NOW = libraryOf([NEW_TREE, PALM]);

const pin = (id: string, hash: string): string => `{ id: ${id}, hash: "${hash}" }`;
const mineOf = (hash: string): string => `{ id: mine, name: Mine, extends: { id: tree, hash: "${hash}" }, figure: { joints: { thighL: 20 } } }`;

const sheetOf = (poses: readonly string[], steps: readonly string[]): SheetSpec => parseSheet([
  'asanakit: 3', 'kind: sheet', 'id: week', 'name: Week', 'poses:', ...poses.map((pose) => `  - ${pose}`),
  'sections:', '  - name: All', '    steps:', ...steps.map((pose) => `      - { pose: ${pose} }`), '',
].join('\n'));

const SHEET = sheetOf([pin('tree', treeHash), pin('palm', palmHash), mineOf(treeHash)], ['tree', 'palm', 'mine']);

describe('the poses with a newer drawing', () => {
  it('are exactly those whose hash in the library is another one, a base of a variation among them', async () => {
    expect(await outdatedPins(SHEET, NOW)).toEqual([
      { id: 'tree', as: 'pose', hash: treeHash, pose: NEW_TREE },
      { id: 'mine', as: 'base', hash: treeHash, pose: NEW_TREE },
    ]);
    expect(await outdatedPins(SHEET, libraryOf([TREE, PALM]))).toEqual([]);
  });

  it('are the same when the caller has brought the old ones', async () => {
    expect(await outdatedPins(SHEET, libraryOf([NEW_TREE, PALM], [TREE]))).toHaveLength(2);
  });

  it('are none that the library does not have, that no step names, or that the sheet carries itself', async () => {
    expect(await outdatedPins(sheetOf([pin('gone', NOBODY), pin('tree', treeHash)], ['gone']), NOW)).toEqual([]);
    const carried = '{ id: tree, name: Tree, figure: { joints: { shinL: 60 } } }';
    expect(await outdatedPins(sheetOf([carried, mineOf(treeHash)], ['tree', 'mine']), NOW)).toEqual([]);
  });

  it('are none whose new drawing a variation cannot be made from', async () => {
    const asVariation = parseAnyPose('{ asanakit: 3, kind: pose, id: tree, name: Tree, extends: { id: palm } }');
    const library = { poses: NOW.poses, posesAsWritten: new Map<string, AnyPose>([['tree', asVariation], ['palm', PALM]]) };
    expect((await outdatedPins(SHEET, library)).map(({ id }) => id)).toEqual(['tree']);
  });
});

describe('a yes to the newer drawing', () => {
  it('changes these pins and the bases of these variations, and nothing else', async () => {
    const accepted = await setPins(SHEET, await outdatedPins(SHEET, NOW));
    expect(accepted).toEqual(sheetOf([pin('tree', newTreeHash), pin('palm', palmHash), mineOf(newTreeHash)], ['tree', 'palm', 'mine']));
    expect(await outdatedPins(accepted, NOW)).toEqual([]);
    expect((await resolveSheet(accepted, NOW)).sheet.poses[2]).toMatchObject({ figure: { joints: { shinL: 75, thighL: 20 } } });
  });

  it('never touches an entry it does not name, also one with the id of the new drawing', async () => {
    const carried = '{ id: tree, name: Tree, extends: { id: palm, hash: "' + palmHash + '" }, figure: { joints: { shinL: 10 } } }';
    const sheet = sheetOf([carried, mineOf(treeHash)], ['tree', 'mine']);
    const outdated = await outdatedPins(sheet, libraryOf([NEW_TREE, PALM], [TREE]));
    expect(outdated).toMatchObject([{ id: 'mine', as: 'base' }]);
    const accepted = await setPins(sheet, outdated);
    expect(accepted.poses).toEqual([sheet.poses[0], sheetOf([mineOf(newTreeHash)], ['mine']).poses[0]]);
  });

  it('is what changes the hash of the sheet, and before it nothing does', async () => {
    const library = libraryOf([NEW_TREE, PALM], [TREE]);
    const before = await contentHash(await packSheet(SHEET, 'full', libraryOf([TREE, PALM])));
    expect(await contentHash(await packSheet(SHEET, 'full', library))).toBe(before);
    const accepted = await setPins(SHEET, await outdatedPins(SHEET, library));
    expect(await contentHash(await packSheet(accepted, 'full', library))).not.toBe(before);
  });

  it('can be given to one entry alone', async () => {
    const [first] = await outdatedPins(SHEET, NOW);
    const { poses } = await setPins(SHEET, first === undefined ? [] : [first]);
    expect(poses).toEqual([{ id: 'tree', hash: newTreeHash }, ...SHEET.poses.slice(1)]);
  });

  it('puts the new content of a pose in where the sheet carries it', async () => {
    const sheet = sheetOf(['{ id: tree, name: Tree }', pin('palm', palmHash)], ['tree', 'palm']);
    expect((await setPins(sheet, [{ id: 'tree', as: 'pose', pose: NEW_TREE }])).poses).toEqual([NEW_TREE, SHEET.poses[1]]);
    const mine = parseAnyPose(`{ asanakit: 3, kind: pose, id: mine, name: Mine, extends: { id: tree, hash: "${newTreeHash}" }, breath: hold }`);
    expect((await setPins(SHEET, [{ id: 'mine', as: 'pose', pose: mine }])).poses[2]).toEqual(mine);
  });

  it('gives a hash to a pin that has none, and leaves the keys of other programs', async () => {
    const sheet = sheetOf(['{ id: palm, x-mine: 1 }'], ['palm']);
    expect((await setPins(sheet, [{ id: 'palm', as: 'pose', pose: PALM }])).poses).toEqual([{ id: 'palm', hash: palmHash, 'x-mine': 1 }]);
  });

  it('is an error for an entry that is not there, or that it does not fit', async () => {
    const boat = poseOf('id: boat, name: Boat');
    await expect(setPins(SHEET, [{ id: 'boat', as: 'pose', pose: boat }])).rejects.toThrow('the sheet "week" has no pose "boat" in its list');
    await expect(setPins(SHEET, [{ id: 'palm', as: 'pose', pose: boat }])).rejects.toThrow('"boat" cannot take the place of the pose "palm"');
    await expect(setPins(SHEET, [{ id: 'mine', as: 'base', pose: boat }])).rejects.toThrow('"boat" cannot be the base of "mine"');
    await expect(setPins(SHEET, [{ id: 'palm', as: 'base', pose: PALM }])).rejects.toThrow('"palm" cannot be the base of "palm"');
  });

  it('is an error when an entry gets two, or a variation where a hash is needed', async () => {
    await expect(setPins(SHEET, [{ id: 'tree', as: 'pose', pose: NEW_TREE }, { id: 'tree', as: 'pose', pose: TREE }])).rejects.toThrow('two changes were given for the entry "tree"');
    const tree = parseAnyPose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, extends: { id: palm, hash: "${palmHash}" } }`);
    await expect(setPins(SHEET, [{ id: 'tree', as: 'pose', pose: tree }])).rejects.toThrow('"tree" is a variation of "palm"');
  });
});

describe('the versions a caller has to bring', () => {
  it('are named once each, and are none afterwards', async () => {
    expect(await missingVersions(SHEET, NOW)).toEqual([{ id: 'tree', hash: treeHash }]);
    expect(await missingVersions(SHEET, libraryOf([NEW_TREE, PALM], [TREE]))).toEqual([]);
  });

  it('are also those of a pose the library no longer has, and none that no step needs', async () => {
    expect(await missingVersions(SHEET, libraryOf([PALM]))).toEqual([{ id: 'tree', hash: treeHash }]);
    expect(await missingVersions(sheetOf([pin('gone', NOBODY), pin('palm', palmHash)], ['palm']), NOW)).toEqual([]);
  });
});
