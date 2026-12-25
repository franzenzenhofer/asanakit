import { files } from '@franzenzenhofer/asanakit-library';
import type { PoseSpec, SequenceSpec } from '@asanakit/format/index.js';
import { buildWholeLibrary } from '@asanakit/library/index.js';
import { renderSvg } from '@asanakit/render/scene.js';

export interface LibraryEntry {
  readonly pose: PoseSpec;
  readonly yaml: string;
}

interface ParsedLibrary {
  readonly entries: readonly LibraryEntry[];
  readonly byId: ReadonlyMap<string, LibraryEntry>;
  readonly poses: ReadonlyMap<string, PoseSpec>;
  readonly sequences: readonly SequenceSpec[];
}

let cache: ParsedLibrary | null = null;

/** Parse the bundled YAML once; the YAML itself is the only shipped truth. */
export const library = (): ParsedLibrary => {
  if (cache !== null) return cache;

  const { poses, poseEntries, sequences } = buildWholeLibrary(files, 'the bundled library');
  const entries = [...poseEntries.values()].map(({ file, value }) => ({ pose: value, yaml: file.text }));
  entries.sort((a, b) => a.pose.name.localeCompare(b.pose.name));
  cache = {
    entries,
    byId: new Map(entries.map((e) => [e.pose.id, e])),
    poses,
    sequences: [...sequences.values()],
  };
  return cache;
};

/** The families the bundled poses have, each once, sorted. */
export const families = (): string[] =>
  [...new Set(library().entries.flatMap((e) => e.pose.family ?? []))].sort();

/** What a pose can be filed under: the library's families, and the one it has now if the library lacks it. */
export const familyChoices = (current: string | undefined): string[] => {
  const known = families();
  return current === undefined || known.includes(current) ? known : [...known, current];
};

const thumbs = new WeakMap<PoseSpec, string>();

/** Small figure-only SVG for a card or a sheet step, rendered on demand and cached. */
export const thumbnail = (pose: PoseSpec): string => {
  const hit = thumbs.get(pose);
  if (hit !== undefined) return hit;
  const svg = renderSvg({ ...pose, physics: 'none' }, { width: 180, height: 220, style: 'minimal', background: 'none' });
  thumbs.set(pose, svg);
  return svg;
};

export interface LibraryFilter {
  readonly query: string;
  readonly family: string | null;
  readonly difficulty: number | null;
}

export const emptyFilter: LibraryFilter = { query: '', family: null, difficulty: null };

export const matches = (pose: PoseSpec, filter: LibraryFilter): boolean => {
  if (filter.family !== null && pose.family !== filter.family) return false;
  if (filter.difficulty !== null && pose.difficulty !== filter.difficulty) return false;
  if (filter.query !== '') {
    const haystack = [pose.id, pose.name, pose.sanskrit ?? '', pose.english ?? '', ...pose.tags].join(' ').toLowerCase();
    if (!haystack.includes(filter.query.toLowerCase())) return false;
  }
  return true;
};
