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
let names: string[];
let styles: string;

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
  const sheets = names.filter((name) => name.endsWith('.css'));
  styles = (await Promise.all(sheets.map((name) => readFile(join(out, 'assets', name), 'utf8')))).join('\n');
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the built page of the new Studio', () => {
  it('loads scripts and styles only from addresses with a content hash', () => {
    const loaded = [...page.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1] ?? '');
    expect(loaded).toHaveLength(2);
    expect(loaded.filter((address) => !/^\/assets\/.+-[\w-]{8}\.(?:js|css)$/.test(address))).toEqual([]);
  });

  it('brings the typeface of the design as files of its own', () => {
    expect(names.filter((name) => name.startsWith('SourceSans3-') && name.endsWith('.ttf'))).toHaveLength(3);
  });

  it('changes its layout at the widths of the design', () => {
    expect(styles.match(/@media[^{]*/g)).toEqual(['@media(min-width:900px)', '@media(min-width:1200px)']);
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
