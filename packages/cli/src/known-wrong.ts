/**
 * Work in progress of epic E6, and gone with E6-11. The claims under `expect` of the bundled poses were written from the
 * references before the figures were repaired, so some figures break them. `poses/known-wrong.json` of the library names
 * these poses, and lint warns there instead of failing.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { PoseSpec } from '@franzenzenhofer/asanakit-engine';

const LIST = '@franzenzenhofer/asanakit-library/poses/known-wrong.json';

const listedIds = (): readonly string[] =>
  JSON.parse(readFileSync(createRequire(import.meta.url).resolve(LIST), 'utf8')) as readonly string[];

/** The poses themselves and not their ids: the file of somebody else may use the same id and gets no such leave. */
export const knownWrong = (bundled: ReadonlyMap<string, PoseSpec>, ids: readonly string[] = listedIds()): ReadonlySet<PoseSpec> => {
  const strangers = ids.filter((id) => !bundled.has(id));
  if (strangers.length > 0) {
    throw new Error(`poses/known-wrong.json names no pose of the bundled library with ${strangers.map((id) => `"${id}"`).join(', ')}`);
  }
  return new Set(ids.flatMap((id) => bundled.get(id) ?? []));
};
