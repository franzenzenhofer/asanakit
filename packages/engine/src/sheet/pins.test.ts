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
    const outdated = await outdatedPins(SHEET, NOW);
    const accepted = await setPins(SHEET, outdated.map(({ pose }) => pose));
    expect(accepted).toEqual(sheetOf([pin('tree', newTreeHash), pin('palm', palmHash), mineOf(newTreeHash)], ['tree', 'palm', 'mine']));
    expect(await outdatedPins(accepted, NOW)).toEqual([]);
    expect((await resolveSheet(accepted, NOW)).sheet.poses[2]).toMatchObject({ figure: { joints: { shinL: 75, thighL: 20 } } });
  });

  it('is what changes the hash of the sheet, and before it nothing does', async () => {
    const library = libraryOf([NEW_TREE, PALM], [TREE]);
    const before = await contentHash(await packSheet(SHEET, 'full', libraryOf([TREE, PALM])));
    expect(await contentHash(await packSheet(SHEET, 'full', library))).toBe(before);
    expect(await contentHash(await packSheet(await setPins(SHEET, [NEW_TREE]), 'full', library))).not.toBe(before);
  });

  it('can be given to one entry alone', async () => {
    const { poses } = await setPins(SHEET, [NEW_TREE], ['tree']);
    expect(poses).toEqual([{ id: 'tree', hash: newTreeHash }, ...SHEET.poses.slice(1)]);
  });

  it('puts the new content of a pose in where the sheet carries it', async () => {
    const sheet = sheetOf(['{ id: tree, name: Tree }', pin('palm', palmHash)], ['tree', 'palm']);
    expect((await setPins(sheet, [NEW_TREE])).poses).toEqual([NEW_TREE, SHEET.poses[1]]);
    const mine = parseAnyPose(`{ asanakit: 3, kind: pose, id: mine, name: Mine, extends: { id: tree, hash: "${newTreeHash}" }, breath: hold }`);
    expect((await setPins(SHEET, [mine])).poses[2]).toEqual(mine);
  });

  it('gives a hash to a pin that has none', async () => {
    expect((await setPins(sheetOf(['{ id: palm }'], ['palm']), [PALM])).poses).toEqual([{ id: 'palm', hash: palmHash }]);
  });

  it('is an error for a pose or an entry that it does not concern', async () => {
    await expect(setPins(SHEET, [poseOf('id: boat, name: Boat')])).rejects.toThrow('the sheet "week" has no pose "boat" to change');
    await expect(setPins(SHEET, [NEW_TREE], ['palm'])).rejects.toThrow('the sheet "week" has no pose "tree" to change among palm');
    await expect(setPins(SHEET, [NEW_TREE], ['tree', 'palm'])).rejects.toThrow('none of the given poses is for the entry "palm"');
  });

  it('is an error when two contents are given for one id, or a variation where a hash is needed', async () => {
    await expect(setPins(SHEET, [NEW_TREE, TREE])).rejects.toThrow('two different poses "tree" were given');
    const tree = parseAnyPose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, extends: { id: palm, hash: "${palmHash}" } }`);
    await expect(setPins(SHEET, [tree])).rejects.toThrow('"tree" is a variation of "palm"');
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
