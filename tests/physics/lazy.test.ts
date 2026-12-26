import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const CLI = 'packages/cli/src/bin.ts';
const RECORDER = './tests/physics/record-loaded-scripts.ts';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'lazy-'));
});

afterEach(() => rm(folder, { recursive: true }));

/** Runs Node on the source of the repository and gives the address of every script it loaded. */
const scriptsLoadedBy = async (...args: string[]): Promise<string[]> => {
  const list = join(folder, 'loaded-scripts.txt');
  execFileSync(process.execPath, ['--conditions=asanakit-source', '--import', 'tsx', '--import', RECORDER, ...args], {
    stdio: 'pipe',
    // tsx keeps a cache in the temp folder; this way it leaves with ours.
    env: { ...process.env, TMPDIR: folder, LOADED_SCRIPTS: list },
  });
  return (await readFile(list, 'utf8')).split('\n');
};

const importing = (name: string): string[] => ['--input-type=module', '--eval', `await import('${name}')`];

const drawing = (...options: string[]): string[] => [CLI, 'render', 'balasana', '-o', join(folder, 'pose.svg'), ...options];

const thoseOf = (part: string, scripts: string[]): string[] => scripts.filter((url) => url.includes(part));

/** What `packages/pdf` loads when somebody makes a PDF. */
const PDFKIT = '/node_modules/pdfkit/';

const RAPIER = '/@dimforge/rapier3d-compat/';

// Rapier carries its WASM inside its script, so whoever loads the script has loaded the WASM.
describe('Rapier is loaded', () => {
  test.each([
    ['the engine', '@franzenzenhofer/asanakit-engine'],
    ['the physics package', '@franzenzenhofer/asanakit-physics'],
    ['the package of the CLI', '@franzenzenhofer/asanakit'],
  ])('not by importing %s', async (_, name) => {
    const scripts = await scriptsLoadedBy(...importing(name));
    // Every one of them brings the engine, which shows that the list is a real one.
    expect(thoseOf('/packages/engine/src/index.ts', scripts)).toHaveLength(1);
    expect(thoseOf(RAPIER, scripts)).toEqual([]);
  });

  test('not by the help of the CLI', async () => {
    const scripts = await scriptsLoadedBy(CLI, '--help');
    expect(thoseOf(CLI, scripts)).toHaveLength(1);
    expect(thoseOf(RAPIER, scripts)).toEqual([]);
  });

  test('not by drawing a pose as authored', async () => {
    expect(thoseOf(RAPIER, await scriptsLoadedBy(...drawing()))).toEqual([]);
  });

  test('by settling a pose', async () => {
    expect(thoseOf(RAPIER, await scriptsLoadedBy(...drawing('--settle')))).toHaveLength(1);
  });
});

describe('the PDF writer is loaded', () => {
  test.each([
    ['the PDF package', '@franzenzenhofer/asanakit-pdf'],
    ['the package of the CLI', '@franzenzenhofer/asanakit'],
  ])('not by importing %s', async (_, name) => {
    const scripts = await scriptsLoadedBy(...importing(name));
    expect(thoseOf('/packages/pdf/src/pdf.ts', scripts)).toHaveLength(1);
    expect(thoseOf(PDFKIT, scripts)).toEqual([]);
  });

  test('by drawing a PDF', async () => {
    expect(thoseOf(PDFKIT, await scriptsLoadedBy(CLI, 'render', 'balasana', '-o', join(folder, 'pose.pdf')))).not.toEqual([]);
  });
});
