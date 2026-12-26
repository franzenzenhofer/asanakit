/** Sentences of the builder. */
import type { Hold } from '../../engine/step-edits.js';
import { countWords } from '../words.js';

/** A section that came without a name is called by its place. */
export const sectionName = (name: string, index: number): string => (name.trim() === '' ? `Section ${index + 1}` : name);

export const removedWords = (name: string, steps: number): string =>
  (steps === 0 ? `'${name}' is removed.` : `'${name}' is removed with ${countWords(steps, 'step')}.`);

export const duplicatedWords = (name: string): string => `There is a second '${name}' right after the first.`;

export const addedWords = (name: string, section: string): string => `${name} is in '${section}'.`;

export const roundsUnit = (repeat: number): string => (repeat === 1 ? 'round' : 'rounds');

export const holdUnit = (unit: Hold['unit']) => (amount: number): string => (amount === 1 ? unit.slice(0, -1) : unit);
