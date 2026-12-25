import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { buildWholeLibrary } from '@franzenzenhofer/asanakit-engine';

const STUDIO = fileURLToPath(new URL('../', import.meta.url));
const { poses, sequences } = buildWholeLibrary(files, 'the bundled library');

let folder: string;
let page: string;
let llms: string;
let names: string[];
let scripts: string;
let built: string[];

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'studio-'));
  const out = join(folder, 'out');
  execFileSync('npx', ['vite', 'build', '--outDir', out], {
    cwd: STUDIO,
    stdio: 'pipe',
    // The build tools keep caches in the temp folder; this way they leave with ours.
    env: { ...process.env, TMPDIR: folder },
  });
  page = await readFile(join(out, 'index.html'), 'utf8');
  llms = await readFile(join(out, 'llms.txt'), 'utf8');
  built = await readdir(out);
  names = await readdir(join(out, 'assets'));
  const programs = names.filter((name) => name.endsWith('.js'));
  scripts = (await Promise.all(programs.map((name) => readFile(join(out, 'assets', name), 'utf8')))).join('\n');
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built Studio page', () => {
  it('carries every pose and sequence that Node loads', () => {
    expect(files).toHaveLength(poses.size + sequences.size);
    expect(files.filter(({ path }) => !scripts.includes(path))).toEqual([]);
    expect(scripts.match(/[\w/-]+\.pose\.yaml/g)).toHaveLength(poses.size);
    expect(scripts.match(/[\w/-]+\.seq\.yaml/g)).toHaveLength(sequences.size);
  });

  it('states the number of poses that ship, in the page and in llms.txt', () => {
    const stated = (text: string): string[] => text.match(/\d+(?=[- ]pose)/g) ?? [];
    const count = String(poses.size);
    expect(stated(page)).toEqual([count]);
    expect(stated(llms)).toEqual([count, count]);
  });

  it.each(['index.html', 'llms.txt'])('takes that number from the data: %s holds none typed by hand', async (name) => {
    expect(await readFile(join(STUDIO, name), 'utf8')).not.toMatch(/\d+[- ]pose/);
  });

  it('loads scripts and styles only from addresses with a content hash', () => {
    const loaded = [...page.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1] ?? '');
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((address) => !/^\/assets\/.+-[\w-]{8}\.(?:js|css)$/.test(address))).toEqual([]);
  });

  it('brings no physics engine: the Studio draws every pose as authored', () => {
    expect(names.filter((name) => /rapier|physics|\.wasm$/i.test(name))).toEqual([]);
    expect(scripts).not.toMatch(/rapier/i);
  });

  it('holds nothing of the new Studio, which grows in src/ until it takes over', async () => {
    const words = 'Studio has no page at this address';
    expect(await readFile(join(STUDIO, 'src/screens/screen.tsx'), 'utf8')).toContain(words);
    expect(scripts).not.toContain(words);
    expect(page).toContain('asanakit Studio - the asana editor');
    expect(built.filter((name) => name.endsWith('.html'))).toEqual(['index.html']);
  });

  // This address must never change: installed apps look for their update there.
  it('registers the service worker at /sw.js', () => {
    expect(page).toContain("navigator.serviceWorker.register('/sw.js', { scope: '/' })");
  });
});
