import { files } from '@franzenzenhofer/asanakit-library';
import {
  buildWholeLibrary, parsePose, RECOMMENDED_FAMILIES, renderSvg, searchPoses, serializePose, type PoseLibrary, type PoseSpec, type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from './collection.js';

export interface LibraryEntry {
  readonly pose: PoseSpec;
  /** The whole pose as text. The file may say it as a variation, which this app does not know. */
  readonly yaml: string;
}

interface ParsedLibrary extends PoseLibrary {
  readonly entries: readonly LibraryEntry[];
  readonly byId: ReadonlyMap<string, LibraryEntry>;
  /** Each with every pose whole that its steps name. */
  readonly sheets: readonly SheetSpec[];
}

let cache: ParsedLibrary | null = null;

/** Parse the bundled YAML once; the YAML itself is the only shipped truth. */
export const library = (): ParsedLibrary => {
  if (cache !== null) return cache;

  const { poses, posesAsWritten, sheets } = buildWholeLibrary(files, 'the bundled library');
  const entries = [...poses.values()].map((pose): LibraryEntry => ({
    pose,
    // Written when somebody asks: the page shows all poses and opens one.
    get yaml(): string { return serializePose(pose); },
  }));
  entries.sort((a, b) => a.pose.name.localeCompare(b.pose.name));
  cache = {
    entries,
    byId: new Map(entries.map((e) => [e.pose.id, e])),
    poses,
    posesAsWritten,
    sheets: [...sheets.values()],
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
  const svg = renderSvg(pose, { width: 180, height: 220, style: 'minimal', background: 'none' });
  thumbs.set(pose, svg);
  return svg;
};

export interface LibraryFilter {
  readonly query: string;
  readonly family: string | null;
  readonly difficulty: number | null;
}

export const emptyFilter: LibraryFilter = { query: '', family: null, difficulty: null };

export interface OwnPose {
  readonly pose: PoseSpec;
  readonly saved: SavedPose;
}

export interface FoundPoses {
  readonly own: readonly OwnPose[];
  readonly bundled: readonly LibraryEntry[];
}

const ownPoses = new WeakMap<SavedPose, OwnPose>();

/** An own pose, read once: it is searched again at every key stroke. */
const ownPose = (saved: SavedPose): OwnPose => {
  const known = ownPoses.get(saved);
  if (known !== undefined) return known;
  const own = { pose: parsePose(saved.yaml, saved.id), saved };
  ownPoses.set(saved, own);
  return own;
};

/**
 * What the search field and the chips leave, best find first. All poses are searched together, so that a typing slip
 * is forgiven only when neither the library nor the own poses have what was typed.
 */
export const findPoses = ({ query, family, difficulty }: LibraryFilter, saved: readonly SavedPose[]): FoundPoses => {
  const own = new Map(saved.map(ownPose).map((entry) => [entry.pose, entry]));
  const bundled = new Map(library().entries.map((entry) => [entry.pose, entry]));
  const found = searchPoses(query, [...own.keys(), ...bundled.keys()])
    .filter((pose) => (family === null || pose.family === family) && (difficulty === null || pose.difficulty === difficulty));
  return { own: found.flatMap((pose) => own.get(pose) ?? []), bundled: found.flatMap((pose) => bundled.get(pose) ?? []) };
};
