/** Whatever a command writes, the files it reads stay as they are, also when the name of the output is a link to one of them. */
import { link, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { registerExportCommands } from './export.js';
import { registerRenderCommands } from './render.js';

const LOOSE = 'asanakit: 3\nkind: pose\nid: loose\nname: Loose\nshows: left\nfigure: { joints: { thighL: { flex: 60 } } }\n';

/** Several pages, with a pose that is looked up in the folder `lib`. */
const sheetText = async (): Promise<string> => `asanakit: 3
kind: sheet
id: week
name: Week
print: { columns: 1 }
poses: [{ id: loose, hash: "${await contentHash(parsePose(LOOSE))}" }]
sections: [{ name: All, steps: [${Array.from({ length: 6 }, () => '{ pose: loose }').join(', ')}] }]
`;

let folder: string;

const at = (name: string): string => join(folder, name);

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'inputs-'));
  await mkdir(at('lib'));
  await writeFile(at('p.pose.yaml'), LOOSE);
  await writeFile(at('lib/loose.pose.yaml'), LOOSE);
  await writeFile(at('week.sheet.yaml'), await sheetText());
});

afterEach(() => rm(folder, { recursive: true }));

const run = async (...args: string[]): Promise<void> => {
  const program = new Command();
  registerRenderCommands(program);
  registerExportCommands(program);
  await program.parseAsync(args, { from: 'user' });
};

/** The text of every file in the folder, by its path. */
const contents = async (): Promise<Record<string, string>> => {
  const entries = (await readdir(folder, { recursive: true, withFileTypes: true })).filter((entry) => !entry.isDirectory());
  const paths = entries.map(({ name, parentPath }) => join(parentPath, name));
  return Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await readFile(path, 'utf8')] as const)));
};

const SHEET = ['sheet', '--spec', 'week.sheet.yaml', '--lib', 'lib'];

/** A command, its `--out`, the file it reads, and the name that leads there: the output itself or one page of it. */
type Writer = readonly [args: readonly string[], out: string, input: string, page?: string];

const WRITERS: readonly Writer[] = [
  [['render', 'p.pose.yaml'], 'a.svg', 'p.pose.yaml'],
  [['render', 'p.pose.yaml'], 'a.png', 'p.pose.yaml'],
  [['render', 'p.pose.yaml'], 'a.pdf', 'p.pose.yaml'],
  [['render', 'loose', '--lib', 'lib'], 'a.svg', 'lib/loose.pose.yaml'],
  [['sheet', 'p.pose.yaml', 'navasana'], 'a.svg', 'p.pose.yaml'],
  [['sheet', 'p.pose.yaml', 'navasana'], 'a.pdf', 'p.pose.yaml'],
  [['sheet', '--all', '--lib', 'lib'], 'a.png', 'lib/loose.pose.yaml'],
  [SHEET, 'a.html', 'week.sheet.yaml'],
  [SHEET, 'a.pdf', 'week.sheet.yaml'],
  [SHEET, 'a.html', 'lib/loose.pose.yaml'],
  [SHEET, 'a.svg', 'week.sheet.yaml', 'a-2.svg'],
  [['strip', 'p.pose.yaml', 'navasana'], 'a.svg', 'p.pose.yaml'],
  [['strip', 'navasana', 'p.pose.yaml'], 'a.png', 'p.pose.yaml'],
  [['gltf', 'p.pose.yaml'], 'a.glb', 'p.pose.yaml'],
  [['gltf', 'p.pose.yaml'], 'a.gltf', 'p.pose.yaml'],
];

const inFolder = (args: readonly string[]): string[] => args.map((arg) => (/\.yaml$|^lib$/.test(arg) ? at(arg) : arg));

describe.each([
  { what: 'a symbolic link to', makeLink: symlink },
  { what: 'a second name of', makeLink: link },
])('$what a file that is read is not written to', ({ makeLink }) => {
  test.each(WRITERS.map((writer) => ({ writer, name: JSON.stringify(writer) })))('$name', async ({ writer: [args, out, input, page = out] }) => {
    await makeLink(at(input), at(page));
    const before = await contents();
    await expect(run(...inFolder(args), '-o', at(out))).rejects.toThrow(`--out: ${at(page)} is the file ${at(input)}, which this command reads. Choose another name.`);
    expect(await contents()).toEqual(before);
  });
});

test('nor is a file that is read under its own name, whatever its extension', async () => {
  await writeFile(at('p.svg'), LOOSE);
  await expect(run('render', at('p.svg'), '-o', `${folder}/lib/../p.svg`)).rejects.toThrow('which this command reads');
  expect(await readFile(at('p.svg'), 'utf8')).toBe(LOOSE);
});

test('a link to a link, in a folder that is a link, is found too', async () => {
  await symlink(folder, at('again'));
  await symlink(at('again/p.pose.yaml'), at('first'));
  await symlink('first', at('a.svg'));
  await expect(run('render', at('p.pose.yaml'), '-o', at('again/a.svg'))).rejects.toThrow('which this command reads');
  expect(await readFile(at('p.pose.yaml'), 'utf8')).toBe(LOOSE);
});

test('a file that is read by a way through a link and up again is found: the system goes through the link first', async () => {
  await mkdir(at('real/sub'), { recursive: true });
  await symlink(at('real/sub'), at('way'));
  await writeFile(at('real/pose.svg'), LOOSE);
  await expect(run('render', `${folder}/way/../pose.svg`, '-o', at('real/pose.svg'))).rejects.toThrow('which this command reads');
  expect(await readFile(at('real/pose.svg'), 'utf8')).toBe(LOOSE);
});

test('a print with a letter that no page can show is not begun: no page is written, also none before that letter', async () => {
  const steps = [...Array.from({ length: 6 }, () => '{ pose: loose }'), '{ pose: loose, note: 漢 }'].join(', ');
  await writeFile(at('week.sheet.yaml'), (await sheetText()).replace(/steps: \[.*?\] \}/, `steps: [${steps}] }`));
  const before = await contents();
  for (const out of ['a.png', 'a.pdf']) await expect(run(...inFolder(SHEET), '-o', at(out)), out).rejects.toThrow('has no character "漢" (U+6F22)');
  expect(await contents()).toEqual(before);
});

test('a picture beside the pose, and one in the place of an older picture, are written', async () => {
  await run('render', at('p.pose.yaml'), '-o', at('p.svg'));
  await run('render', at('p.pose.yaml'), '-o', at('p.svg'), '--title');
  expect(await readFile(at('p.svg'), 'utf8')).toContain('>Loose<');
});
