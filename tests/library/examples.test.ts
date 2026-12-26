import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { EXAMPLES_FOLDER, FAMILIES_FOLDER, familySheets, galleryExamples } from '../../scripts/gallery.js';
import { readmePaths } from '../../scripts/readme-links.js';
import { bundledLibrary, renderPng, STYLE_NAMES } from '@franzenzenhofer/asanakit';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const library = bundledLibrary();
const examples = galleryExamples(library);
const readme = await readFile(join(ROOT, 'README.md'), 'utf8');

// Tracked files only: what the system or an editor drops into the folder is not an example.
const trackedExamples = (): string[] =>
  execFileSync('git', ['ls-files', '-z', '.'], { cwd: EXAMPLES_FOLDER, encoding: 'utf8' })
    .split('\0')
    .filter((file) => file !== '' && existsSync(join(EXAMPLES_FOLDER, file)));

/** Only compares. `npm run gallery` is the one way to write the files. */
describe('the pictures in examples/', () => {
  test.each(examples)('$name shows what the engine draws today, as SVG and PNG', async ({ name, svg, pngWidth }) => {
    const drawn = { [`${name}.svg`]: Buffer.from(svg), [`${name}.png`]: renderPng(svg, { width: pngWidth }) };
    for (const [file, content] of Object.entries(drawn)) {
      const stored = await readFile(join(EXAMPLES_FOLDER, file));
      // Not toEqual: its diff of a whole sheet would bury the message.
      if (!stored.equals(content)) expect.fail(`examples/${file} is out of date. Run: npm run gallery`);
    }
  });

  test('are the ones scripts/gallery.ts draws, each as SVG and PNG', () => {
    const drawn = examples.flatMap(({ name }) => [`${name}.svg`, `${name}.png`]);
    const tracked = trackedExamples();
    expect(tracked.filter((file) => !drawn.includes(file)), 'files no example draws').toEqual([]);
    expect(drawn.filter((file) => !tracked.includes(file)), 'examples without a tracked file').toEqual([]);
  });
});

describe('the pictures in docs/library/families/', () => {
  const sheets = familySheets(library);

  test.each(sheets)('$name shows the poses of the family as they are today', async ({ name, svg, pngWidth }) => {
    const stored = await readFile(join(FAMILIES_FOLDER, `${name}.png`));
    if (!stored.equals(renderPng(svg, { width: pngWidth }))) expect.fail(`${name}.png is out of date. Run: npm run gallery, and look at it`);
    expect(stored.byteLength, 'small enough for the release notes').toBeLessThan(400_000);
  });

  test('are one for each family, and together they show every pose', async () => {
    const files = await readdir(FAMILIES_FOLDER);
    expect(files.filter((file) => file.endsWith('.png')).sort()).toEqual(sheets.map(({ name }) => `${name}.png`).sort());
    const missing = [...library.poses.keys()].filter((id) => !sheets.some(({ svg }) => svg.includes(`>${id}</text>`)));
    expect(missing).toEqual([]);
  });
});

describe('README.md', () => {
  test('links only pictures that exist', () => {
    const pictures = [...readme.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(([, path = '']) => path);
    expect(pictures).not.toEqual([]);
    expect(pictures.filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
  });

  test('names every style with its name for people, and no other', () => {
    const list = /- \*\*Five styles\*\*[^]*?\n- /.exec(readme)?.[0] ?? '';
    const named = [...list.matchAll(/`([\w-]+)`\s+\(([\w-]+)/g)].map(([, id, name]) => [id, name]);
    expect(Object.fromEntries(named)).toEqual(STYLE_NAMES);
  });
});

describe('the READMEs', () => {
  test('name the number of poses the library has, wherever they name one', async () => {
    const texts = await Promise.all(readmePaths(ROOT).map((path) => readFile(join(ROOT, path), 'utf8')));
    const counts = texts.flatMap((text) => [...text.matchAll(/(\d+)[-\s](?:poses?|asanas?)\b/g)].map(([, count]) => Number(count)));
    expect(counts).not.toEqual([]);
    expect([...new Set(counts)]).toEqual([library.poses.size]);
  });
});
