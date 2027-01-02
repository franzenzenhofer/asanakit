import { signal } from '@preact/signals';
import { LIBRARY_FAMILIES } from '../../engine/library.js';
import type { Chip } from '../../ui/chips.js';

/** Beside the families stand everything, and what the teacher made or kept. */
export const ALL = 'all';
export const YOURS = 'yours';

/** What the asanas are narrowed to. */
export interface Filters {
  /** A family, `ALL` or `YOURS`. */
  readonly shelf: string;
  /** 1 to 5, or `ALL`. */
  readonly level: string;
}

interface Filed {
  readonly family?: string | undefined;
  readonly difficulty?: number | undefined;
}

export const NO_FILTERS: Filters = { shelf: ALL, level: ALL };

/** "arm-balance" is written for files. */
export const familyWords = (family: string): string => `${family.charAt(0).toUpperCase()}${family.slice(1).replaceAll('-', ' ')}`;

/** A family is named after what is in it, and some of these words say one of them. */
const ONE_OF_MANY: ReadonlySet<string> = new Set(['forward-fold', 'twist', 'backbend', 'arm-support', 'arm-balance', 'inversion', 'transition']);

export const shelfWords = (family: string): string => `${familyWords(family)}${ONE_OF_MANY.has(family) ? 's' : ''}`;

export const SHELVES: readonly Chip<string>[] = [
  { value: ALL, label: 'All' }, { value: YOURS, label: 'Yours', isOwn: true },
  ...LIBRARY_FAMILIES.map((family) => ({ value: family, label: shelfWords(family) })),
];

export const LEVELS: readonly Chip<string>[] = [{ value: ALL, label: 'All levels' }, ...['1', '2', '3', '4', '5'].map((level) => ({ value: level, label: `Level ${level}` }))];

/** For an asana of the Library. Nobody asks for the level of an own one. */
export const passes = ({ shelf, level }: Filters, { family, difficulty }: Filed): boolean =>
  shelf !== YOURS && (shelf === ALL || family === shelf) && (level === ALL || String(difficulty) === level);

export const passesOwn = ({ shelf, level }: Filters, { family, difficulty }: Filed): boolean =>
  shelf === YOURS || ((shelf === ALL || family === shelf) && (level === ALL || String(difficulty) === level));

/** It outlives the screen, so whoever comes back from an asana finds the asanas as they were. */
export const filters = signal<Filters>(NO_FILTERS);
