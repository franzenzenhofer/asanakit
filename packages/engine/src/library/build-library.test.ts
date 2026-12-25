import { describe, expect, test } from 'vitest';
import { buildLibrary, buildWholeLibrary, isLibraryFile, type LibraryFile } from './build-library.js';

const poseFile = (path: string, id: string): LibraryFile => ({ path, text: `asanakit: 3\nkind: pose\nid: ${id}\nname: ${id}\n` });

const sequenceFile = (path: string, id: string, poses: readonly string[]): LibraryFile => ({
  path,
  text: JSON.stringify({ asanakit: 3, kind: 'sequence', id, name: id, sections: [{ name: 'All', steps: poses.map((pose) => ({ pose })) }] }),
});

describe('buildLibrary', () => {
  test('collects poses and sequences by id', () => {
    const library = buildLibrary([
      sequenceFile('flow.seq.json', 'flow', ['tree', 'lunge']),
      poseFile('tree.pose.yaml', 'tree'),
      poseFile('lunge.pose.yml', 'lunge'),
    ]);
    expect(library.problems).toEqual([]);
    expect([...library.poses.keys()]).toEqual(['tree', 'lunge']);
    expect([...library.sequences.keys()]).toEqual(['flow']);
  });

  test('gives every pose together with its file', () => {
    const tree = poseFile('standing/a.pose.yaml', 'tree');
    const { poses, poseEntries } = buildLibrary([tree]);
    expect([...poseEntries]).toEqual([['tree', { file: tree, value: poses.get('tree') }]]);
  });

  test('reports every problem with its path and keeps what is good', () => {
    const library = buildLibrary([
      poseFile('tree.pose.yaml', 'tree'),
      { path: 'broken.pose.yaml', text: 'asanakit: 3\nkind: pose\nid: [' },
      { path: 'empty.pose.yaml', text: 'asanakit: 3\nkind: pose\n' },
      poseFile('tree-again.pose.yaml', 'tree'),
      sequenceFile('good.seq.yaml', 'good', ['tree']),
      sequenceFile('good-again.seq.yaml', 'good', ['tree']),
      sequenceFile('lost.seq.yaml', 'lost', ['nowhere', 'tree', 'nowhere', 'gone']),
      { path: 'notes.txt', text: 'hello' },
    ]);

    expect([...library.poses.keys()]).toEqual(['tree']);
    expect([...library.sequences.keys()]).toEqual(['good']);

    const messagesFor = (path: string): string[] =>
      library.problems.filter((problem) => problem.file === path).map((problem) => problem.message);
    expect(messagesFor('broken.pose.yaml')).toHaveLength(1);
    expect(messagesFor('empty.pose.yaml').map((message) => message.split(':')[0])).toEqual(['id (line 1)', 'name (line 1)']);
    expect(messagesFor('tree-again.pose.yaml')).toEqual(['duplicate pose id "tree", already used by tree.pose.yaml']);
    expect(messagesFor('good-again.seq.yaml')).toEqual(['duplicate sequence id "good", already used by good.seq.yaml']);
    expect(messagesFor('lost.seq.yaml')).toEqual([
      'All, step 1: unknown pose "nowhere"', 'All, step 3: unknown pose "nowhere"', 'All, step 4: unknown pose "gone"',
    ]);
    expect(messagesFor('notes.txt')).toEqual(['neither a pose file nor a sequence file']);
    expect(library.problems).toHaveLength(9);
  });

  test('leaves out a sequence that asks for a side of a pose without one, and says on which line', () => {
    const text = 'asanakit: 3\nkind: sequence\nid: flow\nname: Flow\nsections:\n  - name: All\n    steps:\n      - { pose: tree, side: both }\n';
    const library = buildLibrary([poseFile('tree.pose.yaml', 'tree'), { path: 'flow.seq.yaml', text }]);
    expect([...library.sequences.keys()]).toEqual([]);
    expect(library.problems).toMatchObject([
      { code: 'pose-without-side', file: 'flow.seq.yaml', path: ['sections', 0, 'steps', 0, 'side'], line: 8, section: 'All', step: 1, pose: 'tree' },
    ]);
  });

  test('keeps a pose with a counterpose nobody has, and says on which line it names it', () => {
    const text = 'asanakit: 3\nkind: pose\nid: bridge\nname: Bridge\ncounterposes: [tree, gone]\n';
    const files = [{ path: 'bridge.pose.yaml', text }, poseFile('tree.pose.yaml', 'tree')];
    const library = buildLibrary(files);
    expect([...library.poses.keys()]).toEqual(['bridge', 'tree']);
    expect(library.problems).toMatchObject([
      { code: 'unknown-counterpose', file: 'bridge.pose.yaml', path: ['counterposes', 1], line: 5, pose: 'gone' },
    ]);
    expect(() => buildWholeLibrary(files, 'my poses')).toThrow('bridge.pose.yaml: counterposes.1 (line 5): no pose of the library in use has the id "gone"');
  });

  test('keeps the first of two poses with one id', () => {
    const second: LibraryFile = { path: 'b.pose.yaml', text: 'asanakit: 3\nkind: pose\nid: tree\nname: Second\n' };
    expect(buildLibrary([poseFile('a.pose.yaml', 'tree'), second]).poses.get('tree')?.name).toBe('tree');
  });
});

describe('buildWholeLibrary', () => {
  test('gives the library when nothing is wrong with it', () => {
    const files = [poseFile('tree.pose.yaml', 'tree'), sequenceFile('flow.seq.json', 'flow', ['tree'])];
    expect(buildWholeLibrary(files, 'my poses')).toEqual(buildLibrary(files));
  });

  test('refuses a library with problems and lists all of them', () => {
    const files = [poseFile('a.pose.yaml', 'tree'), poseFile('b.pose.yaml', 'tree'), { path: 'tree.yaml', text: '' }];
    expect(() => buildWholeLibrary(files, 'my poses')).toThrow(
      [
        'my poses: 2 problem(s)',
        '  - b.pose.yaml: duplicate pose id "tree", already used by a.pose.yaml',
        '  - tree.yaml: neither a pose file nor a sequence file',
      ].join('\n'),
    );
  });
});

test('isLibraryFile knows pose and sequence files by their name', () => {
  const names = ['a.pose.yaml', 'a.pose.yml', 'a.pose.json', 'a.seq.yaml', 'a.sheet.yaml', 'a.yaml', 'README.md'];
  expect(names.filter(isLibraryFile)).toEqual(['a.pose.yaml', 'a.pose.yml', 'a.pose.json', 'a.seq.yaml']);
});
