import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as inNode from '../src/engine/read-library.js';
import { libraryPlugin, readForStudio } from '../vite-plugin-library.js';

const goodPose = { path: 'yoga/tree.pose.yaml', text: 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n' };

describe('the library that the build puts into the app', () => {
  it('is what the engine reads from the files, with the same hashes', async () => {
    const made = await import(`data:text/javascript,${encodeURIComponent(await readForStudio())}`) as object;
    expect({ ...made }).toStrictEqual({ ...inNode });
  });

  it('takes the place of the module that reads the files', async () => {
    const load = libraryPlugin().load as (id: string) => Promise<string>;
    expect(await load(fileURLToPath(new URL('../src/engine/read-library.ts', import.meta.url)))).toBe(await readForStudio());
  });

  it.each([
    ['a mistake in a file', 'figure: 5\n', /tree\.pose\.yaml/],
    ['a field that nobody knows', 'colour: red\n', /colour/],
  ])('is not made with %s', async (_what, line, message) => {
    await expect(readForStudio([{ ...goodPose, text: goodPose.text + line }])).rejects.toThrow(message);
  });

  it('is not made when a pin of a sheet is not the hash of the asana', async () => {
    const pin = `sha256:${'0'.repeat(64)}`;
    const sheet = {
      path: 'yoga/sheets/day.sheet.yaml',
      text: `asanakit: 3\nkind: sheet\nid: day\nname: Day\nsections:\n  - name: One\n    steps:\n      - pose: tree\nposes:\n  - { id: tree, hash: "${pin}" }\n`,
    };
    await expect(readForStudio([goodPose, sheet])).rejects.toThrow(/tree/);
  });
});
