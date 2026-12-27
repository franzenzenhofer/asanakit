/**
 * Every CLAUDE.md is read by an AI before it changes anything here, and it believes what it reads. So whatever a file names in
 * code or in a link has to be there: paths, scripts, packages with their entries, exported names and environment variables.
 * A word that is none of these, such as `aim` or `--publish`, is not checked.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { linksIn } from '../scripts/readme-links.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path: string): string => readFileSync(`${ROOT}${path}`, 'utf8');

const WORKSPACES = [...readdirSync(`${ROOT}packages`).map((name) => `packages/${name}`), 'apps/studio'];
const FILES = ['CLAUDE.md', ...WORKSPACES.map((folder) => `${folder}/CLAUDE.md`)];

/** What git knows or would take. Unlike the disk of a Mac it tells `Rig.ts` from `rig.ts`, and it leaves out what a build wrote. */
const repoFiles = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 })
  .split('\0').filter((path) => path !== '');
const repoPaths = new Set(repoFiles.flatMap((path) => path.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/'))));

/** Written by a command and never committed, so nobody can expect them to be there. */
const BUILT = /^(dist|out)\//;

interface Manifest {
  readonly name: string;
  readonly scripts?: Readonly<Record<string, string>>;
  readonly exports?: Readonly<Record<string, unknown>>;
  readonly dependencies?: Readonly<Record<string, string>>;
}

const manifestOf = (folder: string): Manifest => JSON.parse(read(posix.join(folder, 'package.json'))) as Manifest;
const manifests = WORKSPACES.map(manifestOf);
const dependencies = new Set(manifests.flatMap((one) => Object.keys(one.dependencies ?? {})));

const sources = repoFiles.filter((path) => /\.tsx?$/.test(path) && path !== 'tests/claude-md.test.ts').map(read);
const namesIn = (pattern: RegExp): string[] => sources.flatMap((text) => [...text.matchAll(pattern)].map(([, name = '']) => name));
const exportedNames = new Set(namesIn(/^export (?:async )?(?:const|function|class|interface|type) (\w+)/gm));
const variables = new Set(namesIn(/'([A-Z]+(?:_[A-Z]+)+)'/g));

const FENCE = /^```\w*\n([^]*?)^```$/gm;

/** The commands of the fenced blocks without their comments, and what stands between single backticks. */
const codeIn = (text: string): string[] => [
  ...[...text.matchAll(FENCE)].flatMap(([, block = '']) => block.split('\n').map((line) => line.replace(/(^|\s)#.*$/, ''))),
  ...[...text.replace(FENCE, '').matchAll(/`([^`]+)`/g)].map(([, code = '']) => code),
];

/** `<id>` and `*` stand for any name. */
const isPath = (path: string): boolean => {
  if (!/[<*]/.test(path)) return repoPaths.has(path);
  const pattern = path.replace(/[.+()[\]{}]/g, '\\$&').replace(/<[^>]+>|\*/g, '[^/]+');
  return [...repoPaths].some((known) => new RegExp(`^${pattern}$`).test(known));
};

/** A path counts from the root of the repository or from the folder of the file that names it. */
const isThere = (folder: string, token: string): boolean =>
  BUILT.test(token) || [token, posix.join(folder, token)].some((path) => isPath(posix.normalize(path).replace(/\/$/, '')));

const isPackage = (token: string): boolean => {
  const own = manifests.find(({ name }) => token === name || token.startsWith(`${name}/`));
  return own === undefined ? dependencies.has(token) : Object.hasOwn(own.exports ?? {}, `.${token.slice(own.name.length)}`);
};

interface Kind {
  readonly pattern: RegExp;
  /** Of the whole token, or of the part that the pattern puts in brackets. */
  readonly isKnown: (name: string, folder: string) => boolean;
  readonly fault: string;
}

/** What a token can be. The first that fits decides, and what fits none is not checked. */
const KINDS: readonly Kind[] = [
  { pattern: /^(?:https?:|\/|-)/, isKnown: () => true, fault: '' },
  { pattern: /^@/, isKnown: isPackage, fault: 'no package or entry' },
  { pattern: /^([A-Z_]+)=/, isKnown: (name) => variables.has(name), fault: 'no variable' },
  { pattern: /^\.[\w.]+$/, isKnown: (ending) => repoFiles.some((path) => path.endsWith(ending)), fault: 'no file that ends in' },
  { pattern: /\/|\.(?:tsx?|c?js|json|md|ya?ml|css)$/, isKnown: (path, folder) => isThere(folder, path), fault: 'no path' },
  { pattern: /^(\w*(?:[a-z][A-Z]|[A-Z]_[A-Z])\w*)(?:\(\))?$/, isKnown: (name) => exportedNames.has(name), fault: 'no exported name' },
];

const faultOfToken = (folder: string, token: string): string | undefined => {
  const kind = KINDS.find(({ pattern }) => pattern.test(token));
  if (kind === undefined) return undefined;
  const name = kind.pattern.exec(token)?.[1] ?? token;
  return kind.isKnown(name, folder) ? undefined : `${kind.fault} ${name}`;
};

/** `npm run x`, `npm run -s x` and `npm test`, in the workspace that `-w` names or else in the root. */
const faultOfScript = (code: string): string | undefined => {
  const script = /\bnpm (?:run (?:-s )?([\w:-]+)|(test)\b)/.exec(code)?.slice(1).find((name) => name !== undefined);
  if (script === undefined) return undefined;
  const folder = / -w (\S+)/.exec(code)?.[1] ?? '';
  const isKnown = folder === '' || WORKSPACES.includes(folder);
  return isKnown && Object.hasOwn(manifestOf(folder).scripts ?? {}, script) ? undefined : `no script ${script} in ${folder === '' ? 'the root' : folder}`;
};

const faultsIn = (file: string, text: string): string[] => {
  const folder = posix.dirname(file);
  const codes = codeIn(text);
  const links = linksIn(text).filter((target) => !target.startsWith('http')).map((target) => target.replace(/#.*$/, ''));
  const found = [
    ...codes.map(faultOfScript),
    ...codes.flatMap((code) => code.split(/\s+/)).map((token) => faultOfToken(folder, token)),
    ...links.map((target) => (repoPaths.has(posix.join(folder, target)) ? undefined : `no path ${target}`)),
  ];
  return found.filter((fault) => fault !== undefined);
};

describe('what a CLAUDE.md names', () => {
  it.each(FILES)('is there: %s', (file) => {
    expect(faultsIn(file, read(file))).toEqual([]);
  });

  it('is the same for an AI that looks for AGENTS.md', () => {
    expect(read('AGENTS.md')).toBe(read('CLAUDE.md'));
  });

  const HERE = 'packages/engine/CLAUDE.md';

  it.each([
    ['a path', '`src/core/gone.ts`', 'no path src/core/gone.ts'],
    ['a path in other letters', '`src/core/Rig.ts`', 'no path src/core/Rig.ts'],
    ['a file without its folder', '`rig.ts`', 'no path rig.ts'],
    ['a pattern that fits nothing', '`src/core/*.yaml`', 'no path src/core/*.yaml'],
    ['a kind of file', '`.gone.yaml`', 'no file that ends in .gone.yaml'],
    ['a link', '[the plan](../../docs/gone.md)', 'no path ../../docs/gone.md'],
    ['a script', '`npm run gone`', 'no script gone in the root'],
    ['a script of a package', '```bash\nnpm run gone -w packages/three   # why\n```', 'no script gone in packages/three'],
    ['a package', '`@franzenzenhofer/asanakit-gone`', 'no package or entry @franzenzenhofer/asanakit-gone'],
    ['an entry of a package', '`@franzenzenhofer/asanakit-three/gone`', 'no package or entry @franzenzenhofer/asanakit-three/gone'],
    ['an exported name', '`solveGone`', 'no exported name solveGone'],
    ['a variable', '```bash\nGONE_SEED=7 npx vitest run tests/property\n```', 'no variable GONE_SEED'],
  ])('is missed when it is not there: %s', (_what, text, fault) => {
    expect(faultsIn(HERE, text)).toEqual([fault]);
  });

  it.each([
    '`src/core/rig.ts`, `packages/engine/src/core/`, `src/<folder>/index.ts`, `packages/*/api.md` and `.pose.yaml`',
    '`dist/studio`, `/sw.js`, `https://asanakit.franzai.com/schema/`, `x-` and `--publish`',
    '`npm test -w packages/engine`, `npm run -s dev -- lint` and `npm ci`',
    '`@franzenzenhofer/asanakit-three/viewer`, `@dimforge/rapier3d-compat`, `solvePose` and `STYLE_IDS`',
    '[the plan](../../docs/roadmap/README.md#the-epics)',
    '```bash\nPROPERTY_SEED=7 npx vitest run tests/property   # neither here/nor there\n```',
  ])('is found when it is there: %s', (text) => {
    expect(faultsIn(HERE, text)).toEqual([]);
  });
});
