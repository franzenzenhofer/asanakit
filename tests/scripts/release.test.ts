import { execFile } from 'node:child_process';
import { cp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { publishSchemas, RECORD_FILE, SCHEMA_PATH } from '../../scripts/published-schemas.js';
import { raiseVersions } from '../../scripts/release-version.js';
import { commit, git, makeRepository } from './temp-repository.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** npx would leave its cache in the temp folder of the whole suite. */
process.env['NODE_DISABLE_COMPILE_CACHE'] = '1';

const ENGINE = '@franzenzenhofer/asanakit-engine';
const CLI = '@franzenzenhofer/asanakit';

let folder: string;
let tree: string;
let other: string;
let registry: Server;
/** What stands in the registry: the name of a package and its versions. */
let onNpm: Record<string, readonly string[]>;
/** Every request that wants to change something in the registry. */
let writes: string[];

/** A registry of our own, so that no test can reach npm. It answers as npm does for a package and for a missing one. */
const openRegistry = async (): Promise<void> => {
  onNpm = { [CLI]: ['0.5.0'] };
  writes = [];
  registry = createServer(({ method, url = '' }, response) => {
    if (method !== 'GET') writes.push(`${method} ${url}`);
    const name = decodeURIComponent(url.slice(1));
    const versions = onNpm[name];
    response.writeHead(versions === undefined ? 404 : 200, { 'content-type': 'application/json' });
    if (versions === undefined) return void response.end('{"error":"Not found"}');
    const manifests = Object.fromEntries(versions.map((version) => [version, { name, version }]));
    response.end(JSON.stringify({ name, versions: manifests, 'dist-tags': { latest: versions.at(-1) } }));
  });
  await new Promise<void>((resolve) => registry.listen(0, '127.0.0.1', resolve));
};

const closeRegistry = (): Promise<unknown> => new Promise((resolve) => registry.close(resolve));

const writeJson = (path: string, value: unknown): Promise<void> => writeFile(join(tree, path), `${JSON.stringify(value, null, 2)}\n`);

const push = (message: string): void => {
  git(tree, 'add', '-A');
  git(tree, 'commit', '-m', message);
  git(tree, 'push', 'origin', 'main');
};

/** A small workspace with our scripts and our release settings, committed and pushed. It has no gates to run. */
const fillTree = async (): Promise<void> => {
  for (const name of ['packages/engine', 'packages/cli', 'apps/studio', SCHEMA_PATH, 'docs/spec']) await mkdir(join(tree, name), { recursive: true });
  const devDependencies = { [CLI]: '0.6.0' };
  await writeJson('package.json', { name: 'workspace', private: true, type: 'module', workspaces: ['packages/*', 'apps/*'], devDependencies });
  await writeJson('package-lock.json', { name: 'workspace', lockfileVersion: 3, packages: {} });
  await writeJson('packages/engine/package.json', { name: ENGINE, version: '0.6.0' });
  await writeJson('packages/cli/package.json', { name: CLI, version: '0.6.0', dependencies: { [ENGINE]: '0.6.0' } });
  await writeJson('apps/studio/package.json', { name: 'asanakit-studio', version: '0.6.0', private: true, dependencies: { [ENGINE]: '0.6.0' } });
  await writeFile(join(tree, 'CHANGELOG.md'), '# Changelog\n\n## Unreleased\n\n- Next.\n\n## 0.6.0 - 2026-07-13\n\n- The Studio.\n');
  await writeJson(`${SCHEMA_PATH}/pose-v1.json`, {});
  await writeJson(RECORD_FILE, {});
  publishSchemas(tree);
  await writeFile(join(tree, '.gitignore'), 'node_modules\n');
  await cp(join(root, 'scripts'), join(tree, 'scripts'), { recursive: true });
  await cp(join(root, '.changeset'), join(tree, '.changeset'), { recursive: true });
  await symlink(join(root, 'node_modules'), join(tree, 'node_modules'));
  push('Workspace');
};

/** Runs the script of the small workspace as a person would, with nobody logged in to npm. */
const release = (...args: string[]): Promise<{ code: number; output: string }> =>
  new Promise((resolve) => {
    const env = {
      ...process.env,
      TMPDIR: folder,
      npm_config_registry: `http://127.0.0.1:${(registry.address() as AddressInfo | null)?.port ?? 9}/`,
      npm_config_userconfig: join(folder, 'no-login'),
      npm_config_cache: join(folder, 'cache'),
      npm_config_fetch_retries: '0',
    };
    execFile(process.execPath, ['--import', 'tsx', join(tree, 'scripts/release.ts'), ...args], { cwd: tree, env }, (error, stdout, stderr) =>
      resolve({ code: error === null ? 0 : Number(error.code), output: stdout + stderr }),
    );
  });

const tagsOnOrigin = (): string => git(tree, 'ls-remote', '--tags', 'origin');

beforeEach(async () => {
  ({ folder, tree, other } = await makeRepository());
  await openRegistry();
  await fillTree();
});

afterEach(async () => {
  await closeRegistry();
  await rm(folder, { recursive: true, force: true });
  // Whatever a test here does, nothing may ever be sent to a registry.
  expect(writes).toEqual([]);
});

describe('npm run release without a confirmation', () => {
  it('prints the plan and changes nothing', async () => {
    const { code, output } = await release();
    expect(output).toContain('npm run release -- --publish 0.6.0');
    expect(output.indexOf(`1. ${ENGINE}\n`)).toBeGreaterThan(0);
    expect(output.indexOf(`2. ${CLI}\n`)).toBeGreaterThan(output.indexOf(`1. ${ENGINE}\n`));
    expect(code).toBe(0);
    expect(tagsOnOrigin()).toBe('');
    expect(git(tree, 'status', '--porcelain')).toBe('');
  });

  it('says how far an earlier run came', async () => {
    onNpm[ENGINE] = ['0.6.0'];
    git(tree, 'push', 'origin', 'HEAD:refs/tags/v0.6.0');
    const { code, output } = await release();
    expect(output).toContain(`On npm: ${ENGINE}. Missing: ${CLI}`);
    expect(code).toBe(0);
  });
});

/** The first package is out, the second is not, and somebody has pushed to main since. */
const stopPartway = async (): Promise<void> => {
  onNpm[ENGINE] = ['0.6.0'];
  git(tree, 'push', 'origin', 'HEAD:refs/tags/v0.6.0');
  git(other, 'pull', 'origin', 'main');
  await commit(other, 'theirs.txt');
  git(other, 'push', 'origin', 'main');
};

describe('a release that stopped partway, when main has moved on', () => {
  it('goes on from its commit, on main and without a branch', async () => {
    await stopPartway();
    for (const place of [['switch', 'main'], ['switch', '--detach', 'HEAD']]) {
      git(tree, ...place);
      const { code, output } = await release();
      expect(output).toContain(`On npm: ${ENGINE}. Missing: ${CLI}`);
      expect(output).toContain('npm run release -- --publish 0.6.0');
      expect(code).toBe(0);
    }
    // Nobody is logged in here, so the confirmed one ends behind all checks of the commit.
    expect((await release('--publish', '0.6.0')).output).toMatch(/npm login/);
  });

  it('says on the new commit how to finish it, and those commands lead there', async () => {
    await stopPartway();
    git(tree, 'pull', 'origin', 'main');
    const { code, output } = await release('--publish', '0.6.0');
    expect(output).toContain('git fetch origin tag v0.6.0 && git switch --detach v0.6.0 && npm ci && npm run release -- --publish 0.6.0');
    expect(code).toBe(1);
    git(tree, 'fetch', 'origin', 'tag', 'v0.6.0');
    git(tree, 'switch', '--detach', 'v0.6.0');
    expect((await release()).code).toBe(0);
  });

  it('starts anew from the tip while nothing is on npm', async () => {
    await stopPartway();
    delete onNpm[ENGINE];
    const { code, output } = await release('--publish', '0.6.0');
    expect(output).toMatch(/Nothing of 0\.6\.0 is on npm yet.*git push origin --delete v0\.6\.0/);
    expect(code).toBe(1);
  });

  it('does not go on from a commit that is not on main', async () => {
    git(tree, 'switch', '-c', 'side');
    await commit(tree, 'second.txt');
    onNpm[ENGINE] = ['0.6.0'];
    git(tree, 'push', 'origin', 'HEAD:refs/tags/v0.6.0');
    const { code, output } = await release('--publish', '0.6.0');
    expect(output).toMatch(/not on origin\/main: push/);
    expect(code).toBe(1);
  });
});

/** Each line breaks one condition. The confirmation is given, so only the check stands before the release. */
const BREAKS: readonly (readonly [string, RegExp, () => unknown])[] = [
  ['a changed file', /not committed: commit/, () => writeFile(join(tree, 'CHANGELOG.md'), 'changed')],
  ['another branch', /is on side, not on main/, () => git(tree, 'switch', '-c', 'side')],
  ['a commit that is not pushed', /not on origin\/main: push/, () => commit(tree, 'second.txt')],
  [
    'a commit that is not pushed, with a branch of this tree that is called origin/main',
    /not on origin\/main: push/,
    async () => {
      await commit(tree, 'second.txt');
      git(tree, 'branch', 'origin/main');
    },
  ],
  [
    'to go on when somebody else has pushed',
    /behind origin\/main: update/,
    async () => {
      git(other, 'pull', 'origin', 'main');
      await commit(other, 'theirs.txt');
      git(other, 'push', 'origin', 'main');
    },
  ],
  [
    'a pose file that git ignores',
    /secret\.pose\.yaml.*move it out/,
    async () => {
      await writeFile(join(tree, '.git/info/exclude'), 'secret.pose.yaml\n');
      await mkdir(join(tree, 'packages/library/poses'), { recursive: true });
      await writeFile(join(tree, 'packages/library/poses/secret.pose.yaml'), '');
    },
  ],
  [
    'a version of a pose that git ignores',
    /secret\.pose\.json.*move it out/,
    async () => {
      await writeFile(join(tree, '.git/info/exclude'), 'secret.pose.json\n');
      await mkdir(join(tree, 'packages/library/revisions'), { recursive: true });
      await writeFile(join(tree, 'packages/library/revisions/secret.pose.json'), '');
    },
  ],
  ['a version that is out', /0\.6\.0 is released/, () => Object.assign(onNpm, { [CLI]: ['0.5.0', '0.6.0'], [ENGINE]: ['0.6.0'] })],
  [
    'a version the changelog does not know',
    /no entry for 0\.6\.0/,
    async () => {
      await writeFile(join(tree, 'CHANGELOG.md'), '# Changelog\n\n## Unreleased\n\n- Next.\n');
      push('Forget the entry');
    },
  ],
  [
    'a schema that is not on the list of the published ones',
    /does not list pose-v2\.json.*release:version/,
    async () => {
      await writeJson(`${SCHEMA_PATH}/pose-v2.json`, {});
      push('A new version of the format');
    },
  ],
  [
    'a published schema that was changed',
    /pose-v1\.json is published and was changed/,
    async () => {
      await writeJson(`${SCHEMA_PATH}/pose-v1.json`, { title: 'pose' });
      push('Change the format');
    },
  ],
  ['to guess when the registry does not answer', /npm could not be asked/, closeRegistry],
];

describe('npm run release refuses', () => {
  it.each(BREAKS)('%s', async (_name, refusal, breakIt) => {
    await breakIt();
    const { code, output } = await release('--publish', '0.6.0');
    expect(output).toMatch(refusal);
    expect(code).toBe(1);
    expect(tagsOnOrigin()).toBe('');
  });

  it('a confirmation that names another version', async () => {
    const { code, output } = await release('--publish', '1.0.0');
    expect(output).toMatch(/confirms 1\.0\.0.*is 0\.6\.0/);
    expect(code).toBe(1);
    expect(tagsOnOrigin()).toBe('');
  });

  it('arguments it does not know, and a confirmation without a version', async () => {
    for (const args of [['--publish'], ['--yes'], ['0.6.0']]) expect((await release(...args)).code, args.join(' ')).toBe(1);
    expect(tagsOnOrigin()).toBe('');
  });

  it('to start the gates when nobody is logged in to npm', async () => {
    const { code, output } = await release('--publish', '0.6.0');
    expect(output).toMatch(/npm login/);
    expect(output).not.toContain('A gate failed');
    expect(code).toBe(1);
    expect(tagsOnOrigin()).toBe('');
  });
});

describe('npm run release:version', () => {
  const read = (path: string): Promise<string> => readFile(join(tree, path), 'utf8');

  it('raises every package, what they need of each other, the app and the root', async () => {
    expect(raiseVersions(tree, 'major')).toBe('1.0.0');
    for (const file of ['package.json', 'packages/engine/package.json', 'packages/cli/package.json', 'apps/studio/package.json']) {
      expect(await read(file)).toContain('"1.0.0"');
      expect(await read(file)).not.toContain('0.6.0');
    }
    expect(await read('CHANGELOG.md')).toMatch(/## Unreleased\n\n## 1\.0\.0 - \d{4}-\d\d-\d\d\n\n- Next\./);
    expect(git(tree, 'status', '--porcelain', '--', '.changeset')).toBe('');
  });

  it('publishes the schemas that are new', async () => {
    await writeJson(`${SCHEMA_PATH}/pose-v2.json`, {});
    push('A new version of the format');
    raiseVersions(tree, 'major');
    expect(Object.keys(JSON.parse(await read(RECORD_FILE)) as object)).toEqual(['pose-v1.json', 'pose-v2.json']);
  });

  it('refuses a published schema that was changed, and touches nothing', async () => {
    await writeJson(`${SCHEMA_PATH}/pose-v1.json`, { title: 'pose' });
    push('Change the format');
    expect(() => raiseVersions(tree, 'major')).toThrow(/pose-v1\.json is published and was changed/);
    expect(git(tree, 'status', '--porcelain')).toBe('');
  });

  it('refuses any other word, a tree with changes and a changelog with nothing new, and touches nothing', async () => {
    expect(() => raiseVersions(tree, '1.0.0')).toThrow(/major, minor or patch/);
    await writeFile(join(tree, 'new.txt'), '');
    expect(() => raiseVersions(tree, 'major')).toThrow(/not committed: commit/);
    expect(git(tree, 'status', '--porcelain')).toBe('?? new.txt');
    await writeFile(join(tree, 'CHANGELOG.md'), '# Changelog\n\n## Unreleased\n');
    push('Nothing new');
    expect(() => raiseVersions(tree, 'major')).toThrow(/says nothing/);
    expect(git(tree, 'status', '--porcelain')).toBe('');
  });
});
