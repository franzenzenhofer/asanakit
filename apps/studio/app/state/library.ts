import { files } from '@franzenzenhofer/asanakit-library';
import { buildWholeLibrary, RECOMMENDED_FAMILIES, renderSvg, type PoseSpec, type SequenceSpec } from '@franzenzenhofer/asanakit-engine';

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

/** What a pose can be filed under: the recommended families, and the one it has now if it is none of them. */
export const familyChoices = (current: string | undefined): readonly string[] => {
  const known: readonly string[] = RECOMMENDED_FAMILIES;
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

/** Capital letters and accents do not count in a search. */
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const matches = (pose: PoseSpec, filter: LibraryFilter): boolean => {
  if (filter.family !== null && pose.family !== filter.family) return false;
  if (filter.difficulty !== null && pose.difficulty !== filter.difficulty) return false;
  if (filter.query !== '') {
    const { id, name, sanskrit = '', translation = '', aliases, tags } = pose;
    const haystack = plain([id, name, sanskrit, translation, ...aliases, ...tags].join(' '));
    if (!haystack.includes(plain(filter.query))) return false;
  }
  return true;
};
