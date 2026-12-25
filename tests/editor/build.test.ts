import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let folder: string;
let page: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'studio-'));
  const out = join(folder, 'out');
  execFileSync('npx', ['vite', 'build', '--config', 'editor/vite.config.ts', '--outDir', out], {
    stdio: 'pipe',
    // The build tools keep caches in the temp folder; this way they leave with ours.
    env: { ...process.env, TMPDIR: folder },
  });
  page = await readFile(join(out, 'index.html'), 'utf8');
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built Studio page', () => {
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
