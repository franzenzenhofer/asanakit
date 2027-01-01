import { describe, expect, test } from 'vitest';
import { contentHash, fork, type PoseSpec, type SheetSpec } from '../format/index.js';
import { buildLibrary, buildWholeLibrary, isLibraryFile, readLibrary, type LibraryFile } from './build-library.js';

const poseFile = (path: string, id: string): LibraryFile => ({ path, text: `asanakit: 4\nkind: pose\nid: ${id}\nname: ${id}\n` });

const sheetFile = (path: string, id: string, poses: readonly string[]): LibraryFile => ({
  path,
  text: JSON.stringify({
    asanakit: 4, kind: 'sheet', id, name: id, sections: [{ name: 'All', steps: poses.map((pose) => ({ pose })) }], poses: poses.map((pose) => ({ id: pose })),
  }, null, 1),
});

describe('buildLibrary', () => {
  test('collects poses and sheets by id', () => {
    const library = buildLibrary([
      sheetFile('flow.sheet.json', 'flow', ['tree', 'lunge']),
      poseFile('tree.pose.yaml', 'tree'),
      poseFile('lunge.pose.yml', 'lunge'),
    ]);
    expect(library.problems).toEqual([]);
    expect([...library.poses.keys()]).toEqual(['tree', 'lunge']);
    expect([...library.sheets.keys()]).toEqual(['flow']);
  });

  test('gives every pose together with its file', () => {
    const tree = poseFile('standing/a.pose.yaml', 'tree');
    const { poses, poseEntries } = buildLibrary([tree]);
    expect([...poseEntries]).toEqual([['tree', { file: tree, value: poses.get('tree') }]]);
  });

  test('reports every problem with its path and keeps what is good', () => {
    const library = buildLibrary([
      poseFile('tree.pose.yaml', 'tree'),
      { path: 'broken.pose.yaml', text: 'asanakit: 4\nkind: pose\nid: [' },
      { path: 'empty.pose.yaml', text: 'asanakit: 4\nkind: pose\n' },
      poseFile('tree-again.pose.yaml', 'tree'),
      sheetFile('good.sheet.yaml', 'good', ['tree']),
      sheetFile('good-again.sheet.yaml', 'good', ['tree']),
      sheetFile('lost.sheet.yaml', 'lost', ['nowhere', 'tree', 'gone']),
      { path: 'notes.txt', text: 'hello' },
    ]);

    expect([...library.poses.keys()]).toEqual(['tree']);
    expect([...library.sheets.keys()]).toEqual(['good']);

    const messagesFor = (path: string): string[] =>
      library.problems.filter((problem) => problem.file === path).map((problem) => problem.message);
    expect(messagesFor('broken.pose.yaml')).toHaveLength(1);
    expect(messagesFor('empty.pose.yaml').map((message) => message.split(':')[0])).toEqual(['id (line 1)', 'name (line 1)']);
    expect(messagesFor('tree-again.pose.yaml')).toEqual(['duplicate pose id "tree", already used by tree.pose.yaml']);
    expect(messagesFor('good-again.sheet.yaml')).toEqual(['duplicate sheet id "good", already used by good.sheet.yaml']);
    expect(messagesFor('lost.sheet.yaml')).toEqual([
      'poses.0.id (line 24): there is no pose with the id "nowhere"', 'poses.2.id (line 30): there is no pose with the id "gone"',
    ]);
    expect(messagesFor('notes.txt')).toEqual([expect.stringContaining('a library is made of poses and sheets')]);
    expect(library.problems).toHaveLength(8);
  });

  test('leaves out a sheet that asks for a side of a pose without one, and says on which line', () => {
    const text = 'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections:\n  - name: All\n    steps:\n      - { pose: tree, side: both }\nposes: [{ id: tree }]\n';
    const library = buildLibrary([poseFile('tree.pose.yaml', 'tree'), { path: 'flow.sheet.yaml', text }]);
    expect([...library.sheets.keys()]).toEqual([]);
    expect(library.problems).toMatchObject([
      { code: 'pose-without-side', file: 'flow.sheet.yaml', path: ['sections', 0, 'steps', 0, 'side'], line: 8, section: 'All', step: 1, pose: 'tree' },
    ]);
  });

  test('keeps a pose with a counterpose nobody has, and says on which line it names it', () => {
    const text = 'asanakit: 4\nkind: pose\nid: bridge\nname: Bridge\ncounterposes: [tree, gone]\n';
    const files = [{ path: 'bridge.pose.yaml', text }, poseFile('tree.pose.yaml', 'tree')];
    const library = buildLibrary(files);
    expect([...library.poses.keys()]).toEqual(['bridge', 'tree']);
    expect(library.problems).toMatchObject([
      { code: 'unknown-counterpose', file: 'bridge.pose.yaml', path: ['counterposes', 1], line: 5, pose: 'gone' },
    ]);
    expect(() => buildWholeLibrary(files, 'my poses')).toThrow('bridge.pose.yaml: counterposes.1 (line 5): no pose of the library in use has the id "gone"');
  });

  test('keeps the first of two poses with one id', () => {
    const second: LibraryFile = { path: 'b.pose.yaml', text: 'asanakit: 4\nkind: pose\nid: tree\nname: Second\n' };
    expect(buildLibrary([poseFile('a.pose.yaml', 'tree'), second]).poses.get('tree')?.name).toBe('tree');
  });
});

const variationFile = (id: string, base: string, rest = ''): LibraryFile => ({
  path: `${id}.pose.yaml`, text: `asanakit: 4\nkind: pose\nid: ${id}\nname: ${id}\nextends: { id: ${base} }\n${rest}`,
});

describe('variations in a library', () => {
  const tree: LibraryFile = { path: 'tree.pose.yaml', text: 'asanakit: 4\nkind: pose\nid: tree\nname: tree\nshows: left\nfigure: { joints: { shinL: 60 } }\n' };
  const low = variationFile('low', 'tree', 'figure: { joints: { shinL: 40 } }\n');

  test('are whole poses like all others, whatever the order of the files', () => {
    const flow: LibraryFile = { path: 'flow.sheet.yaml', text: 'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections: [{ name: A, steps: [{ pose: low, side: both }] }]\nposes: [{ id: low }]\n' };
    for (const files of [[tree, low, flow], [flow, low, tree]]) {
      const library = buildLibrary(files);
      expect(library.problems).toEqual([]);
      expect(library.poses.get('low')).toMatchObject({ id: 'low', shows: 'left', figure: { grounded: true, joints: { shinL: 40 } } });
      expect('extends' in (library.poses.get('low') as PoseSpec)).toBe(false);
      expect(library.poseEntries.get('low')).toEqual({ file: low, value: library.poses.get('low') });
      expect(library.posesAsWritten.get('low')).toMatchObject({ extends: { id: 'tree' } });
      expect([...library.sheets.keys()]).toEqual(['flow']);
    }
  });

  test('without a base, or with one that is a variation, are left out and named with file and line', () => {
    const library = buildLibrary([variationFile('lost', 'gone'), variationFile('lower', 'low'), low, tree]);
    expect([...library.poses.keys()]).toEqual(['low', 'tree']);
    expect(library.problems).toMatchObject([
      { code: 'unknown-base', file: 'lost.pose.yaml', path: ['extends', 'id'], line: 5, base: 'gone' },
      { code: 'base-is-variation', file: 'lower.pose.yaml', path: ['extends', 'id'], line: 5, base: 'low', itsBase: 'tree' },
    ]);
    expect(library.problems).toHaveLength(2);
  });

  test('made for another content of the base are a problem for whoever reads files from anywhere', async () => {
    const hash = await contentHash(buildLibrary([tree]).poses.get('tree') as PoseSpec);
    const pinned = (id: string, to: string): LibraryFile => ({ ...low, path: `${id}.pose.yaml`, text: low.text.replace('id: low', `id: ${id}`).replace('{ id: tree }', `{ id: tree, hash: ${to} }`) });
    const good = await readLibrary([tree, low, pinned('exact', hash)], 'my poses');
    expect([...good.poses.keys()]).toEqual(['tree', 'low', 'exact']);

    const old = `sha256:${'0'.repeat(64)}`;
    await expect(readLibrary([pinned('old', old), variationFile('lost', 'gone'), tree], 'my poses')).rejects.toMatchObject({
      file: 'my poses',
      problems: [{ code: 'base-changed', file: 'old.pose.yaml', path: ['extends', 'hash'], line: 5, base: 'tree', hash: old, found: hash }, { code: 'unknown-base', file: 'lost.pose.yaml' }],
    });
  });
});

describe('the sheets of a library', () => {
  const tree = poseFile('tree.pose.yaml', 'tree');
  const old = `sha256:${'0'.repeat(64)}`;
  const sheetWith = (poses: string): LibraryFile =>
    ({ path: 'week.sheet.yaml', text: `asanakit: 4\nkind: sheet\nid: week\nname: Week\nposes:\n  - ${poses}\n` });

  test('carry the poses of the library and stay as they are written beside that', async () => {
    const library = buildLibrary([tree, sheetFile('flow.sheet.json', 'flow', ['tree'])]);
    const sheet = library.sheets.get('flow') as SheetSpec;
    expect(sheet.poses[0]).toBe(library.poses.get('tree'));
    expect(library.sheetsAsWritten.get('flow')?.value.poses).toEqual([{ id: 'tree' }]);
    // So a library sheet has a hash and can be copied.
    expect(await fork(sheet, 'mine')).toMatchObject({ id: 'mine', derivedFrom: [{ id: 'flow', hash: await contentHash(sheet) }] });
  });

  test('may name a hash, and one of another content is a problem for whoever reads files from anywhere', async () => {
    const hash = await contentHash(buildLibrary([tree]).poses.get('tree') as PoseSpec);
    expect((await readLibrary([tree, sheetWith(`{ id: tree, hash: "${hash}" }`)], 'my poses')).sheets.size).toBe(1);
    await expect(readLibrary([tree, sheetWith(`{ id: tree, hash: "${old}" }`)], 'my poses')).rejects.toMatchObject({
      problems: [{ code: 'pose-changed', file: 'week.sheet.yaml', path: ['poses', 0, 'hash'], line: 6, pose: 'tree', hash: old, found: hash }],
    });
    await expect(readLibrary([tree, sheetWith(`{ id: low, name: Low, extends: { id: tree, hash: "${old}" } }`)], 'my poses')).rejects.toMatchObject({
      problems: [{ code: 'base-changed', file: 'week.sheet.yaml', path: ['poses', 0, 'extends', 'hash'], line: 6, base: 'tree' }],
    });
  });

  test('are told of a counterpose of their own pose that nobody has', () => {
    const library = buildLibrary([tree, sheetWith('{ id: mine, name: Mine, counterposes: [tree, gone] }')]);
    expect(library.problems).toMatchObject([{ code: 'unknown-counterpose', file: 'week.sheet.yaml', path: ['poses', 0, 'counterposes', 1], line: 6, pose: 'gone' }]);
  });
});

describe('buildWholeLibrary', () => {
  test('gives the library when nothing is wrong with it', () => {
    const files = [poseFile('tree.pose.yaml', 'tree'), sheetFile('flow.sheet.json', 'flow', ['tree'])];
    expect(buildWholeLibrary(files, 'my poses')).toEqual(buildLibrary(files));
  });

  test('refuses a library with problems and lists all of them', () => {
    const files = [poseFile('a.pose.yaml', 'tree'), poseFile('b.pose.yaml', 'tree'), { path: 'tree.yaml', text: '' }];
    expect(() => buildWholeLibrary(files, 'my poses')).toThrow(
      [
        'my poses: 2 problem(s)',
        '  - b.pose.yaml: duplicate pose id "tree", already used by a.pose.yaml',
        '  - tree.yaml: a library is made of poses and sheets, in files with a name such as tree.pose.yaml or week.sheet.yaml, and this is none; '
        + 'give it such a name, or take it out',
      ].join('\n'),
    );
  });
});

test('isLibraryFile knows pose and sheet files by their name', () => {
  const names = ['a.pose.yaml', 'a.pose.yml', 'a.pose.json', 'a.sheet.yaml', 'a.recipe.yaml', 'a.yaml', 'README.md'];
  expect(names.filter(isLibraryFile)).toEqual(['a.pose.yaml', 'a.pose.yml', 'a.pose.json', 'a.sheet.yaml']);
});
