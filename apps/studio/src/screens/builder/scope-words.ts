/** Sentences about an asana that one sheet alone has. */

import { stepsWords } from '../words.js';

export const onlyHereWords = (name: string, numbers: readonly number[]): string =>
  `'${name}' is only in this sheet, at ${stepsWords(numbers)}. You do not find it in My work, and no other sheet has it.`;

export const keptWords = (name: string): string => `'${name}' is in My work now. This sheet has not changed.`;
