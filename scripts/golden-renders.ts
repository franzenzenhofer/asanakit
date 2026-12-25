/**
 * The golden renders: a hash of everything the engine draws, and a readable
 * sample of full SVG files, so that a refactor that changes one byte is caught
 * and a change on purpose can be read in a diff.
 *
 * Hashes have no tolerance. The drawing itself is made independent of the last
 * bit of a sine (core/snap.ts in the engine), and a 3D scene is hashed in the rounded form
 * of golden-scene.ts.
 *
 * A key is `<pose or sequence id>/<what is drawn>`. It never holds a source path:
 * files move, the goldens stay.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST_FILE = join(ROOT, 'packages/engine/golden/manifest.json');
const FULL_FILES = join(ROOT, 'packages/engine/golden/svg');
const ACTUAL_FILES = join(ROOT, 'out/golden-actual');

export interface GoldenRender {
  readonly key: string;
  readonly extension: 'svg' | 'txt' | 'png';
  readonly content: string | Uint8Array;
}

interface Fingerprint {
  readonly sha256: string;
  readonly bytes: number;
}

export type Manifest = Readonly<Record<string, Fingerprint>>;

export interface RenderChange {
  readonly key: string;
  readonly kind: 'changed' | 'new' | 'gone';
}

/** Which keys are stored as full files next to their hash. */
export type FullFileRule = (key: string) => boolean;

const fingerprint = (content: string | Uint8Array): Fingerprint => ({
  sha256: createHash('sha256').update(content).digest('hex'),
  bytes: Buffer.byteLength(content),
});

export const manifestOf = (renders: readonly GoldenRender[]): Manifest => {
  const manifest: Record<string, Fingerprint> = {};
  for (const { key, content } of renders) {
    if (manifest[key] !== undefined) throw new Error(`Two golden renders share the key ${key}`);
    manifest[key] = fingerprint(content);
  }
  return manifest;
};

/** One line per key, so a git diff lists the changed keys. */
export const formatManifest = (manifest: Manifest): string => {
  const lines = Object.keys(manifest)
    .sort()
    .map((key) => ` ${JSON.stringify(key)}: ${JSON.stringify(manifest[key])}`);
  return `{\n${lines.join(',\n')}\n}\n`;
};

export const changesBetween = (stored: Manifest, actual: Manifest): RenderChange[] =>
  [...new Set([...Object.keys(stored), ...Object.keys(actual)])].sort().flatMap((key): RenderChange[] => {
    const before = stored[key];
    const now = actual[key];
    if (before === undefined) return [{ key, kind: 'new' }];
    if (now === undefined) return [{ key, kind: 'gone' }];
    return before.sha256 === now.sha256 && before.bytes === now.bytes ? [] : [{ key, kind: 'changed' }];
  });

/** The full files as a manifest of their own: they are compared like any other golden. */
const readFullFiles = async (): Promise<Manifest> => {
  const entries = await readdir(FULL_FILES, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
  const renders = files.map(async (file): Promise<GoldenRender> => ({
    key: relative(FULL_FILES, file).replaceAll(sep, '/').replace(/\.svg$/, ''),
    extension: 'svg',
    content: await readFile(file, 'utf8'),
  }));
  return manifestOf(await Promise.all(renders));
};

/** Every key whose hash or whose full file differs from what is drawn now. */
export const compareRenders = async (
  renders: readonly GoldenRender[],
  isFull: FullFileRule,
): Promise<RenderChange[]> => {
  const stored = JSON.parse(await readFile(MANIFEST_FILE, 'utf8')) as Manifest;
  const byHash = changesBetween(stored, manifestOf(renders));
  const byFile = changesBetween(await readFullFiles(), manifestOf(renders.filter(({ key }) => isFull(key))));
  const listed = new Set(byHash.map(({ key }) => key));
  return [...byHash, ...byFile.filter(({ key }) => !listed.has(key))];
};

export const describeRenderChanges = (changes: readonly RenderChange[]): string => {
  const groups = new Map<string, string[]>();
  for (const { key, kind } of changes) {
    const slash = key.indexOf('/');
    const owner = key.slice(0, slash);
    const what = key.slice(slash + 1) + (kind === 'changed' ? '' : ` (${kind})`);
    groups.set(owner, [...(groups.get(owner) ?? []), what]);
  }
  return [
    `${changes.length} golden renders changed in ${groups.size} poses or sheets`,
    ...[...groups].map(([owner, names]) => `  ${owner}: ${names.join(', ')}`),
  ].join('\n');
};

const writeFiles = async (folder: string, renders: readonly GoldenRender[]): Promise<void> => {
  await rm(folder, { recursive: true, force: true });
  for (const { key, extension, content } of renders) {
    const file = join(folder, `${key}.${extension}`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }
};

/**
 * Put what is drawn now where a person can open it and diff it with the full
 * files. Returns the pattern of the paths, to print next to the keys.
 */
export const writeActualFiles = async (
  renders: readonly GoldenRender[],
  changes: readonly RenderChange[],
): Promise<string> => {
  const changed = new Set(changes.map(({ key }) => key));
  await writeFiles(ACTUAL_FILES, renders.filter(({ key }) => changed.has(key)));
  return join(ACTUAL_FILES, '<pose or sheet>', '<drawing>.svg (.png for a PNG, scene.txt for the 3D scene)');
};

export const writeGoldenFiles = async (renders: readonly GoldenRender[], isFull: FullFileRule): Promise<void> => {
  await writeFile(MANIFEST_FILE, formatManifest(manifestOf(renders)));
  await writeFiles(FULL_FILES, renders.filter(({ key }) => isFull(key)));
};
