/** Sentences of the builder. */
import type { Hold } from '../../engine/step-edits.js';
import type { StoreFault } from '../../store/faults.js';
import type { SessionState } from '../../store/session.js';
import { countWords, faultWords } from '../words.js';

export const MADE = 'This sheet is yours now, and you find it in My work. The original stays as it is.';

/** A section that came without a name is called by its place. */
export const sectionName = (name: string, index: number): string => (name.trim() === '' ? `Section ${index + 1}` : name);

const NOT_STORED = 'Your last changes are only on this page, not in My work.';

const reasonWords = (fault: StoreFault): string => {
  if (fault.code === 'storage-full') return 'This device has no room left for Studio. Make room, then try again.';
  if (fault.code === 'storage-failed') return `The browser did not let Studio use its storage. It says: ${fault.reason}`;
  return faultWords(fault);
};

export const unsavedWords = (fault: StoreFault): string => `${NOT_STORED} ${reasonWords(fault)}`;

const WHY_MOVED: Partial<Record<StoreFault['code'], string>> = {
  'changed-elsewhere': 'was changed in another tab',
  gone: 'was deleted in another tab',
};

/** The other tab keeps what it did, and nothing of this one is lost. */
export const movedWords = ({ from, why }: NonNullable<SessionState<'sheet'>['moved']>, name: string): string =>
  `'${from.name ?? from.id}' ${WHY_MOVED[why] ?? 'cannot be changed any more'}. Your work goes on here in a sheet of its own, '${name}'.`;

export const removedWords = (name: string, steps: number): string =>
  (steps === 0 ? `'${name}' is removed.` : `'${name}' is removed with ${countWords(steps, 'step')}.`);

export const duplicatedWords = (name: string): string => `There is a second '${name}' right after the first.`;

export const addedWords = (name: string, section: string): string => `${name} is in '${section}'.`;

export const roundsUnit = (repeat: number): string => (repeat === 1 ? 'round' : 'rounds');

export const holdUnit = (unit: Hold['unit']) => (amount: number): string => (amount === 1 ? unit.slice(0, -1) : unit);
