/** The drawing commands on real files. They run inside this process; `tests/cli/render.test.ts` starts the CLI itself. */
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { PNG } from 'pngjs';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { registerRenderCommands } from './render.js';

const LOOSE = 'asanakit: 4\nkind: pose\nid: loose\nname: Loose\nshows: left\nfigure: { joints: { thighL: { flex: 60 } } }\n';

const sheetOf = async (count: number): Promise<string> => `asanakit: 4
kind: sheet
id: week
name: Week
print: { columns: 2 }
poses: [{ id: loose, hash: "${await contentHash(parsePose(LOOSE))}" }]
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

/** Its title, the text of each page, and the size of the first one in points. */
const pdfOf = async (name: string): Promise<{ title: unknown; pages: string[]; size: number[] }> => {
  const document = await getDocumentProxy(new Uint8Array(await readFile(at(name))));
  const { info } = await document.getMetadata() as { info: Record<string, unknown> };
  const { text } = await extractText(document, { mergePages: false });
  return { title: info['Title'], pages: text, size: (await document.getPage(1)).view.slice(2) };
};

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
      'render', 'navasana', '-o', at('a.svg'), '-w', '300', '-h', '200', '-s', 'outline', '--camera', '30,15', '--joints',
      '--left-color', '#112233', '--right-color', '#445566', '--background', '#fafafa', '--title', '--caption', '--gaze', '--breath',
      '--no-muscles',
    );
    const svg = await textOf('a.svg');
    for (const part of [
      'width="300"', 'height="200"', 'data-style="outline"', '#112233', '#445566', '#fafafa', 'data-layer="title"', 'data-layer="caption"',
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

  test('as a PDF with the name of the pose as text and as its title', async () => {
    await run('render', 'navasana', '-o', at('a.pdf'), '--title', '-w', '300', '-h', '400');
    expect(await pdfOf('a.pdf')).toEqual({ title: 'Boat Pose', pages: [expect.stringContaining('Nāvāsana')], size: [225, 300] });
  });

  test.each([
    { file: 'a.gif', options: [], message: '"gif" is not a format' },
    { file: 'a.pdf', options: ['--scale', '90'], message: '--scale: no effect' },
    { file: 'a.pdf', options: ['--background', 'white'], message: 'The PDF cannot show the colour "white". Write it as #rrggbb' },
    { file: 'a.svg', options: ['--scale', '90'], message: '--scale: no effect' },
    { file: 'a.html', options: ['--muscles'], message: '--muscles: no effect' },
    { file: 'a.html', options: ['--no-muscles'], message: '--no-muscles: no effect' },
    { file: 'a.svg', options: ['--style', 'crayon'], message: 'Unknown style "crayon"' },
    { file: 'a.svg', options: ['--background', 'nonsense'], message: '--background: "nonsense" is not a colour. Write it as #rrggbb' },
    { file: 'a.svg', options: ['--left-color', '#12'], message: '--left-color: "#12" is not a colour' },
    { file: 'a.svg', options: ['--right-color', 'blue"'], message: '--right-color: "blue"" is not a colour' },
    { file: 'a.png', options: ['--scale', 'wide'], message: '--scale must be a whole number from 1' },
    { file: 'a.png', options: ['--scale', '4294967296'], message: '--scale must be a whole number from 1 to 100000' },
    { file: 'a.png', options: ['--scale', '100000'], message: 'this one would be 100000 x 133333' },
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
      'sheet', 'navasana', 'balasana', '-o', at('a.svg'), '-s', 'outline', '--camera', '30,15', '--joints', '--caption', '--no-muscles',
      '--left-color', '#112233', '--right-color', '#445566', '--background', '#fafafa',
    );
    const svg = await textOf('a.svg');
    for (const part of ['data-style="outline"', '#112233', '#445566', '#fafafa', 'data-layer="words"', 'data-joint=']) {
      expect(svg).toContain(part);
    }
    await run('sheet', 'navasana', 'balasana', '-o', at('own.svg'), '-s', 'outline');
    expect(bonesIn(svg)).not.toEqual(bonesIn(await textOf('own.svg')));
  });

  test('as a PDF of one page, with its title', async () => {
    await run('sheet', 'navasana', 'balasana', '-o', at('a.pdf'), '-c', '2', '-w', '96', '-h', '144', '--sheet-title', 'Two');
    expect(await pdfOf('a.pdf')).toMatchObject({ title: 'Two', pages: [expect.stringContaining('Nāvāsana')] });
    await run('sheet', 'navasana', '-o', at('b.pdf'), '-c', '1', '-w', '96', '-h', '144');
    expect(await pdfOf('b.pdf')).toMatchObject({ title: 'Contact sheet', size: [72, 108] });
  });

  test('settles its figures when told to', async () => {
    await put('loose.pose.yaml', LOOSE);
    await run('sheet', at('loose.pose.yaml'), '-o', at('authored.svg'));
    await run('sheet', at('loose.pose.yaml'), '-o', at('settled.svg'), '--settle');
    expect(bonesIn(await textOf('settled.svg'))).not.toEqual(bonesIn(await textOf('authored.svg')));
  });

  test('of a library, and of a sheet in it', async () => {
    await put('loose.pose.yaml', LOOSE);
    await put(
      'twice.sheet.yaml',
      'asanakit: 4\nkind: sheet\nid: twice\nname: Twice\nsections: [{ name: All, steps: [{ pose: loose, side: both }] }]\nposes: [{ id: loose }]\n',
    );
    await run('sheet', '--all', '--lib', folder, '-o', at('all.svg'));
    await run('sheet', '--sheet', 'twice', '--lib', folder, '-o', at('twice.svg'));
    expect(cellsIn(await textOf('all.svg'))).toBe(1);
    expect(cellsIn(await textOf('twice.svg'))).toBe(2);
    expect([...(await textOf('twice.svg')).matchAll(/\(([LR])\)<\/text>/g)].map(([, letter]) => letter)).toEqual(['R', 'L']);
    expect(await textOf('all.svg')).not.toMatch(/\([LR]\)<\/text>/);
  });

  test('of a sheet nobody knows is an error that names the known ones', async () => {
    await expect(run('sheet', '--sheet', 'nope', '-o', at('a.svg'))).rejects.toThrow('No sheet "nope" in the library. Known: ashtanga');
  });
});

describe('a sheet file', () => {
  const writeWeek = async (count: number): Promise<void> => {
    await put('week.sheet.yaml', await sheetOf(count));
    await put('loose.pose.yaml', LOOSE);
  };
  const runWeek = (...args: string[]): Promise<void> => run('sheet', '--spec', at('week.sheet.yaml'), '--lib', folder, ...args);

  test('writes one numbered file per page', async () => {
    await writeWeek(7);
    await runWeek('-o', at('week.svg'));
    expect((await readdir(folder)).filter((name) => name.endsWith('.svg'))).toEqual(['week-1.svg', 'week-2.svg']);
    const pages = [await textOf('week-1.svg'), await textOf('week-2.svg')];
    expect(pages[1]).toContain('data-sheet-page="2"');
    expect(pages.reduce((figures, page) => figures + cellsIn(page), 0)).toBe(7);
  });

  test('a single page keeps its name, as a PNG too', async () => {
    await writeWeek(1);
    await runWeek('-o', at('week.png'), '--scale', '210');
    expect(await pngOf('week.png')).toMatchObject({ width: 210, height: 297 });
  });

  test('is one PDF with all pages, on the paper that was asked for', async () => {
    await writeWeek(7);
    await runWeek('-o', at('week.pdf'), '--paper', 'letter');
    expect((await readdir(folder)).filter((name) => name.endsWith('.pdf'))).toEqual(['week.pdf']);
    const { title, pages, size } = await pdfOf('week.pdf');
    expect({ title, size }).toEqual({ title: 'Week', size: [612, 792] });
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join(' ').match(/Loose/g)).toHaveLength(7);
  });

  test('settles its figures in a PDF too', async () => {
    await writeWeek(1);
    await runWeek('-o', at('authored.pdf'));
    await runWeek('-o', at('settled.pdf'), '--settle');
    expect((await readFile(at('settled.pdf'))).equals(await readFile(at('authored.pdf')))).toBe(false);
  });

  test('is one page to print, on the paper that was asked for', async () => {
    await writeWeek(3);
    await runWeek('-o', at('week.html'), '--paper', 'letter');
    expect((await textOf('week.html')).match(/<svg [^>]*width="215.9mm"/g)).toHaveLength(2);
    await expect(runWeek('-o', at('week.html'), '--paper', 'a0')).rejects.toThrow('Unknown paper "a0"');
  });

  test('fills no more pages than it is told to, and says so when it needs more', async () => {
    const written: string[] = [];
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation((text) => written.push(String(text)) > 0);
    onTestFinished(() => stderr.mockRestore());
    await writeWeek(20);
    await runWeek('-o', at('two.svg'), '--pages', '2');
    expect((await readdir(folder)).filter((name) => name.startsWith('two'))).toHaveLength(2);
    expect(written.join('')).not.toContain('does not fit');

    await writeWeek(300);
    await runWeek('-o', at('one.svg'), '--pages', '1');
    const pages = (await readdir(folder)).filter((name) => name.startsWith('one')).length;
    expect(pages).toBeGreaterThan(1);
    expect(written.join('')).toContain(`week.sheet.yaml: print.columns: this sheet does not fit on 1 page; it needs ${pages}, with`);
    await expect(runWeek('-o', at('one.svg'), '--pages', '1.5')).rejects.toThrow('--pages must be a whole number from 1 to 1000, got "1.5"');
  });

  test('with a pose that has changed since is an error with its line, and nothing is drawn', async () => {
    await writeWeek(1);
    await put('loose.pose.yaml', LOOSE.replace('flex: 60', 'flex: 61'));
    await expect(runWeek('-o', at('week.svg'))).rejects.toThrow(/poses\.0\.hash \(line 6\): the pose "loose" has changed since this sheet was made/);
    expect(await readdir(folder)).not.toContain('week.svg');
  });

  test('settles its figures when told to, and draws them as authored otherwise', async () => {
    await writeWeek(1);
    await runWeek('-o', at('authored.svg'));
    await runWeek('-o', at('settled.svg'), '--settle');
    const [authored, settled] = (await Promise.all(['authored.svg', 'settled.svg'].map(textOf))).map(bonesIn);
    expect(authored).not.toHaveLength(0);
    // It lies on its back then and is seen from the side, where a shoulder and a hip point at the camera and have no line.
    const limbsIn = (bones?: string[]): number | undefined => bones?.filter((bone) => !/"(clavicle|hip)[LR]"/.test(bone)).length;
    expect(limbsIn(settled)).toBe(limbsIn(authored));
    expect(settled).not.toEqual(authored);
  });
});

describe('a strip', () => {
  const strip = (...args: string[]): Promise<void> => run('strip', 'uttanasana', 'ardha-uttanasana', ...args);

  test('is one row from the first pose to the second, on one ground line and in one size', async () => {
    await strip('-o', at('a.svg'), '-w', '100', '-h', '150', '-n', '4');
    const svg = await textOf('a.svg');
    expect(svg).toMatch(/^<svg [^>]*width="400px" height="150px"/);
    const poses = [...svg.matchAll(/data-pose="([^"]*)"/g)].map(([, id]) => id);
    expect(poses).toEqual(['uttanasana', 'uttanasana-to-ardha-uttanasana-33', 'uttanasana-to-ardha-uttanasana-67', 'ardha-uttanasana']);
    expect(svg).toContain('>33 %<');
    expect(svg).toContain('>67 %<');
  });

  test('has five frames when nobody says how many, and gives the same bytes again', async () => {
    await strip('-o', at('a.svg'));
    await strip('-o', at('b.svg'));
    expect(cellsIn(await textOf('a.svg'))).toBe(5);
    expect(await textOf('b.svg')).toBe(await textOf('a.svg'));
  });

  test('is seen from one place: the camera of the first pose, or the one asked for', async () => {
    const [front, side] = [LOOSE, LOOSE.replace(/loose/i, 'side') + 'camera: side\n'];
    await put('front.pose.yaml', front);
    await put('side.pose.yaml', side);
    const lastOf = async (from: string, ...options: string[]): Promise<string[]> => {
      await run('strip', at(from), at('side.pose.yaml'), '-o', at('a.svg'), '-n', '2', ...options);
      return bonesIn((await textOf('a.svg')).split('data-cell="2"')[1] ?? '');
    };
    const seenFromFront = await lastOf('front.pose.yaml');
    expect(seenFromFront).not.toHaveLength(0);
    expect(await lastOf('side.pose.yaml', '--camera', 'front')).toEqual(seenFromFront);
    expect(await lastOf('side.pose.yaml')).not.toEqual(seenFromFront);
  });

  test('hands every option of the figure to the engine', async () => {
    await strip('-o', at('a.svg'), '-s', 'outline', '--joints', '--left-color', '#112233', '--right-color', '#445566', '--background', '#fafafa');
    const svg = await textOf('a.svg');
    for (const part of ['data-style="outline"', '#112233', '#445566', '#fafafa', 'data-joint=']) expect(svg).toContain(part);
  });

  test('settles its figures when told to', async () => {
    await put('loose.pose.yaml', LOOSE);
    const loose = (file: string, ...options: string[]): Promise<void> =>
      run('strip', 'tadasana', at('loose.pose.yaml'), '-o', at(file), '-n', '3', ...options);
    await loose('authored.svg');
    await loose('settled.svg', '--settle');
    expect(bonesIn(await textOf('settled.svg'))).not.toEqual(bonesIn(await textOf('authored.svg')));
  });

  test('as a PNG as wide as --scale says', async () => {
    await strip('-o', at('a.png'), '-n', '2', '-w', '100', '-h', '100', '--scale', '80');
    expect(await pngOf('a.png')).toMatchObject({ width: 80, height: 40 });
  });

  test.each([
    { file: 'a.html', options: [], message: '"html" is not a format of this command' },
    { file: 'a.svg', options: ['--scale', '90'], message: '--scale: no effect on a strip of frames' },
    { file: 'a.svg', options: ['--frames', '1'], message: '--frames must be a whole number from 2' },
    { file: 'a.svg', options: ['--style', 'crayon'], message: 'Unknown style "crayon"' },
    { file: 'a.svg', options: ['-w', 'wide'], message: '--width must be a whole number from 1' },
  ])('to $file with $options is an error, and nothing is written', async ({ file, options, message }) => {
    await expect(strip('-o', at(file), ...options)).rejects.toThrow(message);
    expect(await readdir(folder)).toEqual([]);
  });

  test('to a pose nobody knows is an error', async () => {
    await expect(run('strip', 'uttanasana', 'nope', '-o', at('a.svg'))).rejects.toThrow('No pose file or library id "nope"');
  });
});
