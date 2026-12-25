/** The drawing commands on real files. They run inside this process; `tests/cli/render.test.ts` starts the CLI itself. */
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { PNG } from 'pngjs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { registerRenderCommands } from './render.js';

const LOOSE = 'asanakit: 3\nkind: pose\nid: loose\nname: Loose\nshows: left\nfigure: { joints: { thighL: { flex: 60 } } }\n';

const sheetOf = (count: number): string => `asanakit: 3
kind: sheet
id: week
name: Week
columns: 2
sections: [{ name: All, steps: [${Array.from({ length: count }, () => '{ pose: loose }').join(', ')}] }]
`;

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'render-'));
});

afterEach(() => rm(folder, { recursive: true }));

const at = (name: string): string => join(folder, name);
const put = (name: string, text: string): Promise<void> => writeFile(at(name), text);
const textOf = (name: string): Promise<string> => readFile(at(name), 'utf8');
const pngOf = async (name: string): Promise<PNG> => PNG.sync.read(await readFile(at(name)));

const run = async (...args: string[]): Promise<void> => {
  const program = new Command();
  registerRenderCommands(program);
  await program.parseAsync(args, { from: 'user' });
};

/** The drawn bones of a picture: they tell a settled figure from one drawn as authored. */
const bonesIn = (svg: string): string[] => svg.match(/<[^>]*data-bone="[^>]*>/g) ?? [];

const cellsIn = (svg: string): number => svg.match(/ data-cell="/g)?.length ?? 0;

describe('render', () => {
  test('hands every option of the figure to the engine', async () => {
    await run(
      'render', 'navasana', '-o', at('a.svg'), '-w', '300', '-h', '200', '-s', 'ink', '--camera', '30,15', '--joints',
      '--left-color', '#112233', '--right-color', '#445566', '--background', '#fafafa', '--title', '--caption', '--gaze', '--breath',
      '--no-muscles',
    );
    const svg = await textOf('a.svg');
    for (const part of [
      'width="300"', 'height="200"', 'data-style="ink"', '#112233', '#445566', '#fafafa', 'data-layer="title"', 'data-layer="caption"',
      'data-drishti="padayoragra"', 'data-breath="inhale"',
    ]) {
      expect(svg).toContain(part);
    }
    expect(svg).not.toContain('data-muscle=');
  });

  test('a pose file, as a PNG as wide as --scale says, in a folder that did not exist', async () => {
    await put('loose.pose.yaml', LOOSE);
    await run('render', at('loose.pose.yaml'), '-o', at('deep/er/a.png'), '--scale', '90');
    expect(await pngOf('deep/er/a.png')).toMatchObject({ width: 90, height: 120 });
  });

  test.each([
    { file: 'a.pdf', options: [], message: '"pdf" is not a format' },
    { file: 'a.svg', options: ['--scale', '90'], message: '--scale: no effect' },
    { file: 'a.html', options: ['--muscles'], message: '--muscles: no effect' },
    { file: 'a.html', options: ['--no-muscles'], message: '--no-muscles: no effect' },
    { file: 'a.svg', options: ['--style', 'crayon'], message: 'Unknown style "crayon"' },
    { file: 'a.png', options: ['--scale', 'wide'], message: '--scale must be a positive number' },
  ])('to $file with $options is an error, and nothing is written', async ({ file, options, message }) => {
    await expect(run('render', 'navasana', '-o', at(file), ...options)).rejects.toThrow(message);
    expect(await readdir(folder)).toEqual([]);
  });
});

describe('a contact sheet', () => {
  test('of named poses', async () => {
    await run('sheet', 'navasana', 'balasana', '-o', at('a.svg'), '-c', '2', '-w', '100', '-h', '150', '--numbered', '--sheet-title', 'Two');
    const svg = await textOf('a.svg');
    expect(svg).toMatch(/^<svg [^>]*width="200px"/);
    expect(cellsIn(svg)).toBe(2);
    expect(svg).toContain('>Two<');
    expect(svg).toContain('>2<');
  });

  test('hands every option of the figure to the engine', async () => {
    await run(
      'sheet', 'navasana', 'balasana', '-o', at('a.svg'), '-s', 'ink', '--camera', '30,15', '--joints', '--caption', '--no-muscles',
      '--left-color', '#112233', '--right-color', '#445566', '--background', '#fafafa',
    );
    const svg = await textOf('a.svg');
    for (const part of ['data-style="ink"', '#112233', '#445566', '#fafafa', 'data-layer="caption"', 'data-joint=']) {
      expect(svg).toContain(part);
    }
    await run('sheet', 'navasana', 'balasana', '-o', at('own.svg'), '-s', 'ink');
    expect(bonesIn(svg)).not.toEqual(bonesIn(await textOf('own.svg')));
  });

  test('settles its figures when told to', async () => {
    await put('loose.pose.yaml', LOOSE);
    await run('sheet', at('loose.pose.yaml'), '-o', at('authored.svg'));
    await run('sheet', at('loose.pose.yaml'), '-o', at('settled.svg'), '--settle');
    expect(bonesIn(await textOf('settled.svg'))).not.toEqual(bonesIn(await textOf('authored.svg')));
  });

  test('of a library, and of a sequence in it', async () => {
    await put('loose.pose.yaml', LOOSE);
    await put(
      'twice.seq.yaml',
      'asanakit: 3\nkind: sequence\nid: twice\nname: Twice\nsections: [{ name: All, steps: [{ pose: loose, side: both }] }]\n',
    );
    await run('sheet', '--all', '--lib', folder, '-o', at('all.svg'));
    await run('sheet', '--sequence', 'twice', '--lib', folder, '-o', at('twice.svg'));
    expect(cellsIn(await textOf('all.svg'))).toBe(1);
    expect(cellsIn(await textOf('twice.svg'))).toBe(2);
  });

  test('of a sequence nobody knows is an error that names the known ones', async () => {
    await expect(run('sheet', '--sequence', 'nope', '-o', at('a.svg'))).rejects.toThrow('Unknown sequence "nope". Known: ashtanga');
  });
});

describe('a sheet file', () => {
  const writeWeek = async (count: number, physics = ''): Promise<void> => {
    await put('week.sheet.yaml', sheetOf(count));
    await put('loose.pose.yaml', `${LOOSE}${physics}`);
  };
  const runWeek = (...args: string[]): Promise<void> => run('sheet', '--spec', at('week.sheet.yaml'), '--lib', folder, ...args);

  test('writes one numbered file per page', async () => {
    await writeWeek(7);
    await runWeek('-o', at('week.svg'));
    expect((await readdir(folder)).filter((name) => name.endsWith('.svg'))).toEqual(['week-1.svg', 'week-2.svg', 'week-3.svg']);
    expect(await textOf('week-2.svg')).toContain('data-sheet-page="2"');
  });

  test('a single page keeps its name, as a PNG too', async () => {
    await writeWeek(1);
    await runWeek('-o', at('week.png'), '--scale', '210');
    expect(await pngOf('week.png')).toMatchObject({ width: 210, height: 297 });
  });

  test('is one page to print, on the paper that was asked for', async () => {
    await writeWeek(3);
    await runWeek('-o', at('week.html'), '--paper', 'letter');
    expect((await textOf('week.html')).match(/<svg [^>]*width="215.9mm"/g)).toHaveLength(2);
    await expect(runWeek('-o', at('week.html'), '--paper', 'a0')).rejects.toThrow('Unknown paper "a0"');
  });

  // Settling is opt-in. Two can opt in: a pose, for itself, and --settle, for every pose of the sheet.
  test('settles a pose that asks for it exactly as --settle does, and draws any other as authored', async () => {
    await writeWeek(1);
    await runWeek('-o', at('authored.svg'));
    await runWeek('-o', at('told.svg'), '--settle');
    await writeWeek(1, 'physics: settle\n');
    await runWeek('-o', at('asked.svg'));
    const [authored, told, asked] = (await Promise.all(['authored.svg', 'told.svg', 'asked.svg'].map(textOf))).map(bonesIn);
    expect(authored).not.toHaveLength(0);
    expect(asked).toEqual(told);
    expect(asked).not.toEqual(authored);
  });
});

describe('sequence', () => {
  test('writes one numbered file per step', async () => {
    await run('sequence', 'surya-namaskara-a', '-o', at('sun'), '--format', 'png', '-w', '60', '-h', '80');
    const files = (await readdir(at('sun'))).sort();
    expect(files.length).toBeGreaterThan(5);
    for (const [index, file] of files.entries()) expect(file).toMatch(new RegExp(`^0*${index + 1}-[a-z-]+\\.png$`));
    expect(await pngOf(`sun/${files[0]}`)).toMatchObject({ width: 60, height: 80 });
  });
});
