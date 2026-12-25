import type { PoseSpec, SheetSpec } from '../format/index.js';
import type { Library } from './build-library.js';

/** What somebody chooses a pose by: its names and what it is sorted under. */
export type ListedPose = Pick<
  PoseSpec, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'difficulty' | 'tags'
>;

export interface ListedSheet extends Pick<SheetSpec, 'id' | 'name'> {
  /** As many as are written down; one with `side: both` is one step. */
  readonly steps: number;
}

export interface LibraryListing {
  readonly poses: readonly ListedPose[];
  readonly sheets: readonly ListedSheet[];
}

const listedPose = ({ id, name, sanskrit, translation, aliases, family, difficulty, tags }: PoseSpec): ListedPose =>
  ({ id, name, sanskrit, translation, aliases, family, difficulty, tags });

const listedSheet = ({ id, name, sections }: SheetSpec): ListedSheet =>
  ({ id, name, steps: sections.reduce((count, { steps }) => count + steps.length, 0) });

/** The contents of a library without the bodies: enough for a list, a menu or a search. */
export const libraryListing = ({ poses, sheets }: Library): LibraryListing => ({
  poses: [...poses.values()].map(listedPose),
  sheets: [...sheets.values()].map(listedSheet),
});
