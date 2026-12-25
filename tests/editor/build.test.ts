import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundledPoses } from './virtual-poses-node.js';

let folder: string;
let page: string;
let llms: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'studio-'));
  const out = join(folder, 'out');
  execFileSync('npx', ['vite', 'build', '--config', 'editor/vite.config.ts', '--outDir', out], {
    stdio: 'pipe',
    // The build tools keep caches in the temp folder; this way they leave with ours.
    env: { ...process.env, TMPDIR: folder },
  });
  page = await readFile(join(out, 'index.html'), 'utf8');
  llms = await readFile(join(out, 'llms.txt'), 'utf8');
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built Studio page', () => {
  it('states the number of poses that ship, in the page and in llms.txt', () => {
    const stated = (text: string): string[] => text.match(/\d+(?=[- ]pose)/g) ?? [];
    const count = String(bundledPoses.length);
    expect(stated(page)).toEqual([count]);
    expect(stated(llms)).toEqual([count, count]);
  });

  it.each(['index.html', 'llms.txt'])('takes that number from the data: %s holds none typed by hand', async (name) => {
    expect(await readFile(join('editor', name), 'utf8')).not.toMatch(/\d+[- ]pose/);
  });

  it('loads scripts and styles only from addresses with a content hash', () => {
    const loaded = [...page.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1] ?? '');
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((address) => !/^\/assets\/.+-[\w-]{8}\.(?:js|css)$/.test(address))).toEqual([]);
  });

  // This address must never change: installed apps look for their update there.
  it('registers the service worker at /sw.js', () => {
    expect(page).toContain("navigator.serviceWorker.register('/sw.js', { scope: '/' })");
  });
});
