import { describe, expect, it } from 'vitest';
import { contentHash, parsePose, type PoseSpec } from '../format/index.js';
import { buildLibrary, buildWholeLibrary, readLibrary, type LibraryFile } from './build-library.js';

/* A hash decides which pose is meant, in a library too. An id alone never takes its place. */

const treeText = (bend: number): string => `asanakit: 3\nkind: pose\nid: tree\nname: Tree\nfigure: { joints: { shinL: ${bend} } }\n`;
const TREE: LibraryFile = { path: 'tree.pose.yaml', text: treeText(30) };
const [libraryHash, sheetHash, nobodyHas] = [await contentHash(parsePose(TREE.text)), await contentHash(parsePose(treeText(60))), `sha256:${'0'.repeat(64)}`];

const OWN_TREE = '{ id: tree, name: Tree, figure: { joints: { shinL: 60 } } }';
const lowOf = (base: string): string => `{ id: low, name: Low, extends: ${base}, breath: hold }`;

/** One step for `low`. */
const sheetOf = (...poses: readonly string[]): LibraryFile => ({
  path: 'week.sheet.yaml',
  text: `asanakit: 3\nkind: sheet\nid: week\nname: Week\nsections: [{ name: A, steps: [{ pose: low }] }]\nposes:\n${poses.map((pose) => `  - ${pose}\n`).join('')}`,
});

const drawnBend = async (...poses: readonly string[]): Promise<unknown> => {
  const { sheets } = await readLibrary([TREE, sheetOf(...poses)], 'my poses');
  return (sheets.get('week')?.poses.find(({ id }) => id === 'low') as PoseSpec).figure.joints.shinL;
};

describe('a sheet of a library', () => {
  it('is drawn with the base that its hash names, whichever of two with one id that is', async () => {
    for (const poses of [[OWN_TREE], []]) expect(await drawnBend(...poses, lowOf(`{ id: tree, hash: "${libraryHash}" }`))).toBe(30);
    expect(await drawnBend(OWN_TREE, lowOf(`{ id: tree, hash: "${sheetHash}" }`))).toBe(60);
  });

  it('is not drawn at all with another one', async () => {
    await expect(readLibrary([TREE, sheetOf(OWN_TREE, lowOf(`{ id: tree, hash: "${nobodyHas}" }`))], 'my poses')).rejects.toMatchObject({
      problems: [{ code: 'base-changed', file: 'week.sheet.yaml', path: ['poses', 1, 'extends', 'hash'], line: 8, base: 'tree', hash: nobodyHas }],
    });
  });

  it('must say which of two different bases with one id it means', async () => {
    const files = [TREE, sheetOf(OWN_TREE, lowOf('{ id: tree }'))];
    const problems = [{ code: 'which-version', kind: 'pose', id: 'tree', path: ['poses', 1, 'extends', 'id'], line: 8 }];
    expect(buildLibrary(files).problems).toMatchObject(problems);
    await expect(readLibrary(files, 'my poses')).rejects.toMatchObject({ problems });
    // Where both are the same there is nothing to choose.
    expect(buildLibrary([{ ...TREE, text: treeText(60) }, files[1] as LibraryFile]).problems).toEqual([]);
  });
});

describe('a library that is built at once', () => {
  it('refuses a hash, because it cannot compare one, and says who can', () => {
    const low: LibraryFile = { path: 'low.pose.yaml', text: `asanakit: 3\nkind: pose\nid: low\nname: Low\nextends: { id: tree, hash: "${libraryHash}" }\n` };
    const library = buildLibrary([TREE, low, { ...sheetOf(`{ id: low, hash: "${libraryHash}" }`) }]);
    expect(library.problems).toMatchObject([
      { code: 'hash-not-compared', file: 'low.pose.yaml', path: ['extends', 'hash'], line: 5, id: 'tree' },
      { code: 'hash-not-compared', file: 'week.sheet.yaml', path: ['poses', 0, 'hash'], line: 7, id: 'low' },
    ]);
    expect([[...library.poses.keys()], [...library.sheets.keys()]]).toEqual([['tree'], []]);
    expect(() => buildWholeLibrary([TREE, low], 'my poses')).toThrow('readLibrary');
  });
});
