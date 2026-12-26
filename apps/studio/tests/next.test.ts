import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolveBreakpoints } from '../postcss-breakpoints.js';

const STUDIO = fileURLToPath(new URL('../', import.meta.url));

let folder: string;
let page: string;
let files: string[];
let names: string[];
let scripts: string;
let styles: string;
let worker: string;
let manifest: unknown;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'studio-next-'));
  const out = join(folder, 'out');
  execFileSync('npx', ['vite', 'build', '--config', 'vite.next.config.ts', '--outDir', out], {
    cwd: STUDIO,
    stdio: 'pipe',
    env: { ...process.env, TMPDIR: folder },
  });
  page = await readFile(join(out, 'index.html'), 'utf8');
  names = await readdir(join(out, 'assets'));
  files = await readdir(out, { recursive: true });
  const textOf = async (ending: string) =>
    (await Promise.all(names.filter((name) => name.endsWith(ending)).map((name) => readFile(join(out, 'assets', name), 'utf8')))).join('\n');
  scripts = await textOf('.js');
  styles = await textOf('.css');
  worker = await readFile(join(out, 'sw.js'), 'utf8');
  manifest = JSON.parse(await readFile(join(out, 'manifest.webmanifest'), 'utf8'));
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built page of the new Studio', () => {
  it('loads scripts and styles only from addresses with a content hash', () => {
    const loaded = [...page.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1] ?? '');
    expect(loaded).toHaveLength(2);
    expect(loaded.filter((address) => !/^\/assets\/.+-[\w-]{8}\.(?:js|css)$/.test(address))).toEqual([]);
  });

  it('brings the typeface of the design as files of its own', () => {
    expect(names.filter((name) => name.startsWith('SourceSans3-') && name.endsWith('.ttf'))).toHaveLength(5);
  });

  it('leaves the page of the building blocks at home', async () => {
    const words = 'Building blocks';
    expect(await readFile(join(STUDIO, 'src/kit/main.tsx'), 'utf8')).toContain(words);
    expect(files.filter((name) => name.endsWith('.html')).sort()).toEqual(['assets/404.html', 'index.html', 'revisions/404.html', 'schema/404.html']);
    expect(scripts).toContain('Page not found');
    expect(scripts).not.toContain(words);
  });

  it('holds the schemas and the page for a schema that is not there, as the deployed one does', () => {
    expect(files.filter((name) => name.startsWith('schema/')).sort()).toEqual(
      ['404.html', 'backup-v3.json', 'collection-v3.json', 'pose-v3.json', 'sheet-v3.json'].map((name) => `schema/${name}`),
    );
  });

  it('serves the versions of the poses, as the deployed one does', () => {
    const versions = files.filter((name) => name.startsWith('revisions/'));
    expect(versions).toContain('revisions/404.html');
    expect(versions.length).toBeGreaterThan(100);
  });

  // At this address an installed Studio, also the one of before E9, looks for its next version. So it must never change.
  it('keeps every file of the app for the time without a connection, by a worker at /sw.js', () => {
    const kept = [...worker.matchAll(/url:"([^"]+)"|"url":"([^"]+)"/g)].map(([, short, long]) => short ?? long);
    const ofTheSite = /^(schema|revisions)\/|404\.html$|^robots\.txt$|^sw\.js$/;
    expect(kept.sort()).toEqual(files.filter((name) => name.includes('.') && !ofTheSite.test(name)).sort());
  });

  it('can be put on the home screen, in the colour of the paper', () => {
    expect(page).toContain('<link rel="manifest" href="/manifest.webmanifest">');
    expect(manifest).toMatchObject({ name: 'asanakit Studio', display: 'standalone', start_url: '/', theme_color: '#fcfbf7' });
  });

  it('changes its layout at the widths of the design and for a printer, and nowhere else', () => {
    expect([...new Set(styles.match(/@media[^{]*/g))]).toEqual(['@media(min-width:900px)', '@media(min-width:1200px)', '@media(min-width:1560px)', '@media print']);
  });
});

describe('the name of a width in a media query', () => {
  it('becomes the width that the tokens give it', () => {
    expect(resolveBreakpoints('(min-width: var(--bp-laptop))')).toBe('(min-width: 900px)');
  });

  it('stops the build when the tokens do not have it', () => {
    expect(() => resolveBreakpoints('(min-width: var(--bp-watch))')).toThrow('no breakpoint --bp-watch');
  });
});
