import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const ENGINE = '@franzenzenhofer/asanakit-engine';

/** Files planted in a small copy of the workspace: the file, what it imports, and the rule that must refuse it. */
const PLANTED = [
  ['apps/studio/src/ui/by-name.ts', ENGINE, 'studio-asks-its-engine-folder'],
  ['apps/studio/src/engine/by-path.ts', '../../../../packages/engine/src/index.js', 'engine-by-name-only'],
  ['apps/studio/src/ui/old-app.ts', '../../app/main.js', 'new-studio-ignores-the-old-app'],
  ['apps/studio/app/new-app.ts', '../src/ui/shell.js', 'old-app-ignores-the-new-studio'],
  ['apps/studio/src/ui/screen.ts', '../screens/screen.js', 'nothing-builds-on-a-screen'],
  ['apps/studio/src/ui/node.ts', 'node:fs', 'studio-ships-only-preact'],
] as const;

/** What the folders are for, in the same copy. */
const ALLOWED = [
  ['apps/studio/src/engine/render.ts', ENGINE],
  ['apps/studio/src/ui/figure.ts', '../engine/render.js'],
  ['apps/studio/src/screens/screen.ts', '../ui/shell.js'],
  ['apps/studio/src/main.ts', './screens/screen.js'],
] as const;

const EMPTY = ['packages/engine/src/index.ts', 'apps/studio/app/main.ts', 'apps/studio/src/ui/shell.ts'];

interface Violation {
  readonly from: string;
  readonly rule: { readonly name: string };
}

let folder: string;
let violations: readonly Violation[];

const write = async (path: string, text: string): Promise<void> => {
  await mkdir(dirname(join(folder, path)), { recursive: true });
  await writeFile(join(folder, path), text);
};

/** `npm run deps` with the real rules, on the copy. */
const cruise = (): readonly Violation[] => {
  const tool = join(REPO, 'node_modules/.bin/depcruise');
  const args = ['--config', join(REPO, '.dependency-cruiser.cjs'), '--output-type', 'json', 'packages', 'apps'];
  const { stdout, stderr } = spawnSync(tool, args, { cwd: folder, encoding: 'utf8' });
  if (stdout === '') throw new Error(stderr);
  return (JSON.parse(stdout) as { summary: { violations: Violation[] } }).summary.violations;
};

beforeAll(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'boundaries-')));
  await Promise.all(EMPTY.map((path) => write(path, 'export {};\n')));
  await Promise.all([...PLANTED, ...ALLOWED].map(([path, target]) => write(path, `import '${target}';\n`)));
  const manifests = ['package.json', 'packages/engine/package.json', 'apps/studio/package.json'];
  await Promise.all(manifests.map((path) => cp(join(REPO, path), join(folder, path))));
  await mkdir(join(folder, 'node_modules', dirname(ENGINE)), { recursive: true });
  await symlink(join(folder, 'packages/engine'), join(folder, 'node_modules', ENGINE));
  violations = cruise();
}, 60_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

describe('the borders of apps/studio/src', () => {
  it.each(PLANTED)('refuse in %s an import of %s', (path, _target, rule) => {
    expect(violations.filter(({ from }) => from === path).map(({ rule: { name } }) => name)).toContain(rule);
  });

  it('allow what the folders are for', () => {
    const planted: readonly string[] = PLANTED.map(([path]) => path);
    expect(violations.filter(({ from }) => !planted.includes(from))).toEqual([]);
  });
});
