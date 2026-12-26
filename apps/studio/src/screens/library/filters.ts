import { signal } from '@preact/signals';
import type { Choice } from '../../ui/choice.js';

/** What the index is narrowed to. Nothing chosen lets everything through. */
export interface Filters {
  readonly family?: string | undefined;
  /** 1 to 5, as text because a select gives it so. */
  readonly level?: string | undefined;
}

interface Filed {
  readonly family?: string | undefined;
  readonly difficulty?: number | undefined;
}

export const LEVELS: readonly Choice<string>[] = ['1', '2', '3', '4', '5'].map((level) => ({ value: level, label: `Level ${level}` }));

/** "arm-balance" is written for files. */
export const familyWords = (family: string): string => `${family.charAt(0).toUpperCase()}${family.slice(1).replaceAll('-', ' ')}`;

export const passes = ({ family, level }: Filters, pose: Filed): boolean =>
  (family === undefined || pose.family === family) && (level === undefined || String(pose.difficulty) === level);

/** It outlives the screen, so whoever comes back from an asana finds the index as it was. */
export const filters = signal<Filters>({});
