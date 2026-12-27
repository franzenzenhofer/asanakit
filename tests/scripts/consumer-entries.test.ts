import { expect, test } from 'vitest';
import { entriesOf, missingFiles, type PackedPackage, programFor } from '../../scripts/consumer-entries.js';

const PACKED: PackedPackage = {
  name: '@x/y',
  exports: {
    '.': { 'asanakit-source': './src/index.ts', types: './dist/index.d.ts', default: './dist/index.js' },
    './node': { 'asanakit-source': './src/node.ts', types: './dist/node.d.ts', default: './dist/node.js' },
    './page.js': './dist/page.js',
    './poses/*': './poses/*',
  },
  bin: { y: 'dist/bin.js' },
  files: ['dist/index.js', 'dist/index.d.ts', 'dist/node.js', 'dist/node.d.ts', 'dist/page.js', 'dist/bin.js', 'poses/yoga/tree.pose.yaml', 'poses/boat.pose.yaml'],
};

test('every entry of the manifest is there under the name of an import, and a pattern with a file that fits it', () => {
  expect(entriesOf(PACKED)).toEqual([
    { specifier: '@x/y', isModule: true }, { specifier: '@x/y/node', isModule: true },
    { specifier: '@x/y/page.js', isModule: false }, { specifier: '@x/y/poses/yoga/tree.pose.yaml', isModule: false },
  ]);
});

test('a whole tarball lacks nothing, and the source is not missed', () => {
  expect(missingFiles(PACKED)).toEqual([]);
});

test.each([
  ['dist/index.js'], ['dist/node.d.ts'], ['dist/page.js'], ['dist/bin.js'],
])('a tarball without %s is found out', (gone) => {
  expect(missingFiles({ ...PACKED, files: PACKED.files.filter((path) => path !== gone) })).toEqual([gone]);
});

test('a pattern that no file fits is found out', () => {
  expect(missingFiles({ ...PACKED, files: PACKED.files.filter((path) => !path.startsWith('poses/')) })).toEqual(['poses/*']);
});

test('the program imports the modules and reads the other files', () => {
  const program = programFor([PACKED]);
  expect(program).toContain("import * as entry1 from '@x/y/node';");
  expect(program).toContain('["@x/y/page.js","@x/y/poses/yoga/tree.pose.yaml"]');
});
