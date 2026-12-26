import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { getRevision } from '@franzenzenhofer/asanakit-library/node';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { buildWholeLibrary, contentHash } from '@franzenzenhofer/asanakit-engine';

const STUDIO = fileURLToPath(new URL('../', import.meta.url));
const { poses, sheets } = buildWholeLibrary(files, 'the bundled library');

let folder: string;
let page: string;
let llms: string;
let names: string[];
let scripts: string;
let built: string[];
let schemaFolder: string[];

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
  schemaFolder = await readdir(join(out, 'schema'));
  names = await readdir(join(out, 'assets'));
  const programs = names.filter((name) => name.endsWith('.js'));
  scripts = (await Promise.all(programs.map((name) => readFile(join(out, 'assets', name), 'utf8')))).join('\n');
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built Studio page', () => {
  it('carries every pose and sheet that Node loads', () => {
    expect(files).toHaveLength(poses.size + sheets.size);
    expect(files.filter(({ path }) => !scripts.includes(path))).toEqual([]);
    expect(scripts.match(/[\w/-]+\.pose\.yaml/g)).toHaveLength(poses.size);
    expect(scripts.match(/[\w/-]+\.sheet\.yaml/g)).toHaveLength(sheets.size);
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

  it('holds the four schemas at the path that is their address', () => {
    const schemas = schemaFolder.filter((name) => name.endsWith('.json'));
    expect(schemas.sort()).toEqual(['backup-v3.json', 'collection-v3.json', 'pose-v3.json', 'sheet-v3.json']);
  });

  // Without a 404.html of its own a folder of Cloudflare Pages answers with the app's page and 200.
  it('has a page for an address under /schema/ that holds nothing', () => {
    expect(schemaFolder).toContain('404.html');
  });

  it('leaves every address under /schema/ to the server, also in an installed app', async () => {
    const worker = await readFile(join(folder, 'out', 'sw.js'), 'utf8');
    expect(worker).toContain('/^\\/schema\\//');
    expect(worker).not.toContain('schema/404.html');
  });

  // A sheet asks for the one drawing it was made with, so the page must not bring them all.
  it('serves every version of a pose as a file of its own, and carries none of them in the page', async () => {
    const folderOfVersions = await readdir(join(folder, 'out', 'revisions'));
    for (const pose of poses.values()) {
      const hash = await contentHash(pose);
      expect(await readFile(join(folder, 'out', revisionPath(hash)), 'utf8'), pose.id).toBe(await getRevision(hash));
      expect(scripts, pose.id).not.toContain(hash.slice('sha256:'.length));
    }
    expect(folderOfVersions.filter((name) => !/^[0-9a-f]{64}\.pose\.json$/.test(name))).toEqual(['404.html']);
  });

  it('leaves the versions to the server: an installed app does not fetch them all at once', async () => {
    const worker = await readFile(join(folder, 'out', 'sw.js'), 'utf8');
    expect(worker).toContain('/^\\/revisions\\//');
    expect(worker).not.toMatch(/revisions\/[\w.]+"/);
  });

  // This address must never change: installed apps look for their update there.
  it('registers the service worker at /sw.js', () => {
    expect(page).toContain("navigator.serviceWorker.register('/sw.js', { scope: '/' })");
  });
});
