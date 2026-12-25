import { FormatError } from '@franzenzenhofer/asanakit-engine';

/** A document with every default filled in, or what is wrong with it, one line per problem. */
export interface Checked<T> {
  readonly spec?: T;
  readonly errors: readonly string[];
}

/** The engine throws at a document it cannot complete. The app goes on and shows the problems instead. */
export const checked = <T>(complete: () => T): Checked<T> => {
  try {
    return { spec: complete(), errors: [] };
  } catch (error) {
    if (error instanceof FormatError) return { errors: error.problems.map(({ message }) => message) };
    throw error;
  }
};
