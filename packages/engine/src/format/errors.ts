import type { Fault, Place, Problem } from './problem.js';
import { messageOf } from './problem-message.js';

export const problemOf = (fault: Fault, place: Place): Problem => ({ ...fault, ...place, message: messageOf(fault, place) });

/** Every failure asanakit raises on bad input, so a CLI can print it without a stack trace. */
export class FormatError extends Error {
  constructor(
    readonly file: string,
    readonly problems: readonly Problem[],
  ) {
    const lines = problems.map((problem) => (problem.file === undefined ? problem.message : `${problem.file}: ${problem.message}`));
    super(`${file}: ${problems.length} problem(s)\n  - ${lines.join('\n  - ')}`);
    this.name = 'FormatError';
  }
}
