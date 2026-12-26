/**
 * Which JSON Schemas are published, and what they said then. A schema is published by the first release that carries it,
 * and from then on it never changes: docs/spec/PROMISE.md. `npm run release:version` writes the list, `npm run release`
 * refuses to go on without it, and a test compares it with the files.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The folder of the schemas, which the Studio serves. */
export const SCHEMA_PATH = 'apps/studio/public/schema';

/** The list: the name of each published file and the hash of its bytes. */
export const RECORD_FILE = 'docs/spec/published-schemas.json';

type Hashes = Readonly<Record<string, string>>;

const hashOf = (file: string): string => `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`;

/** Every schema that lies in the folder now. */
const presentSchemas = (tree: string): Hashes => {
  const names = readdirSync(join(tree, SCHEMA_PATH)).filter((name) => name.endsWith('.json')).sort();
  return Object.fromEntries(names.map((name) => [name, hashOf(join(tree, SCHEMA_PATH, name))]));
};

const publishedSchemas = (tree: string): Hashes => JSON.parse(readFileSync(join(tree, RECORD_FILE), 'utf8')) as Hashes;

/** One sentence for each published schema that is not what it was. */
export const brokenPromises = (tree: string): readonly string[] => {
  const present = presentSchemas(tree);
  return Object.entries(publishedSchemas(tree)).filter(([name, hash]) => present[name] !== hash).map(([name]) => {
    const what = present[name] === undefined ? 'is gone' : 'was changed';
    return `${name} is published and ${what}: bring the old file back, and make the change in a new version of the format.`;
  });
};

export const unpublishedSchemas = (tree: string): readonly string[] => {
  const published = publishedSchemas(tree);
  return Object.keys(presentSchemas(tree)).filter((name) => published[name] === undefined);
};

export const assertPromisesKept = (tree: string): void => {
  const broken = brokenPromises(tree);
  if (broken.length > 0) throw new Error(broken.join('\n'));
};

/** What goes out must be on the list. */
export const assertAllPublished = (tree: string): void => {
  assertPromisesKept(tree);
  const missing = unpublishedSchemas(tree);
  if (missing.length > 0) throw new Error(`${RECORD_FILE} does not list ${missing.join(', ')}. \`npm run release:version\` writes it.`);
};

/** Puts every schema of the folder on the list. */
export const publishSchemas = (tree: string): void => {
  assertPromisesKept(tree);
  writeFileSync(join(tree, RECORD_FILE), `${JSON.stringify(presentSchemas(tree), null, 2)}\n`);
};
