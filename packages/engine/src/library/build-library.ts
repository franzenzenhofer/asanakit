import {
  parsePose,
  parseSequence,
  FormatError,
  placesIn,
  problemOf,
  type Fault,
  type PoseSpec,
  type Problem,
  type SequenceSpec,
} from '../format/index.js';
import { poseFinder, stepProblems } from '../sheet/index.js';
import { counterposeProblems } from './counterposes.js';

/** One file of a library: where it came from and what it says. */
export interface LibraryFile {
  readonly path: string;
  readonly text: string;
}

/** A problem and the path of the file it is in. */
export type LibraryProblem = Problem & { readonly file: string };

export interface Library {
  readonly poses: ReadonlyMap<string, PoseSpec>;
  readonly sequences: ReadonlyMap<string, SequenceSpec>;
}

/** What a file says, together with the file itself. */
export interface LibraryEntry<T> {
  readonly file: LibraryFile;
  readonly value: T;
}

/** Everything that is good, and everything that is wrong. The caller decides whether a problem is fatal. */
export interface BuiltLibrary extends Library {
  /** The same poses with their files, for a caller that needs the text as it was written. */
  readonly poseEntries: ReadonlyMap<string, LibraryEntry<PoseSpec>>;
  readonly problems: readonly LibraryProblem[];
}

interface FileKind<T> {
  readonly name: string;
  readonly pattern: RegExp;
  readonly parse: (text: string, path: string) => T;
}

const POSE: FileKind<PoseSpec> = { name: 'pose', pattern: /\.pose\.(ya?ml|json)$/, parse: parsePose };
const SEQUENCE: FileKind<SequenceSpec> = { name: 'sequence', pattern: /\.seq\.(ya?ml|json)$/, parse: parseSequence };

/** Whether a file belongs in a library, by its name. */
export const isLibraryFile = (path: string): boolean => POSE.pattern.test(path) || SEQUENCE.pattern.test(path);

interface Collected<T> {
  readonly entries: ReadonlyMap<string, LibraryEntry<T>>;
  readonly problems: readonly LibraryProblem[];
}

/** A problem of a file as a whole. */
const fileProblem = (file: string, fault: Fault): LibraryProblem => ({ ...problemOf(fault, { path: [] }), file });

const problemsOf = (error: unknown, file: string): LibraryProblem[] => {
  if (!(error instanceof FormatError)) throw error;
  return error.problems.map((problem) => ({ ...problem, file }));
};

/** Read all files of one kind. The first file with an id keeps it; a later one is a problem. */
const collect = <T extends { readonly id: string }>(files: readonly LibraryFile[], kind: FileKind<T>): Collected<T> => {
  const entries = new Map<string, LibraryEntry<T>>();
  const problems: LibraryProblem[] = [];
  for (const file of files.filter(({ path }) => kind.pattern.test(path))) {
    const { path, text } = file;
    try {
      const value = kind.parse(text, path);
      const first = entries.get(value.id);
      if (first === undefined) entries.set(value.id, { file, value });
      else problems.push(fileProblem(path, { code: 'duplicate-id', kind: kind.name, id: value.id, firstFile: first.file.path }));
    } catch (error) {
      problems.push(...problemsOf(error, path));
    }
  }
  return { entries, problems };
};

const valuesById = <T>(entries: ReadonlyMap<string, LibraryEntry<T>>): Map<string, T> =>
  new Map([...entries].map(([id, { value }]) => [id, value]));

/**
 * Turn the text of pose and sequence files into a library. It reads no disk, so
 * it runs the same in a browser and in Node, and it reports every problem at
 * once. A sequence with a step that cannot be drawn cannot be practised: it is left out.
 * A pose with a counterpose nobody has can still be drawn, so it stays.
 */
export const buildLibrary = (files: readonly LibraryFile[]): BuiltLibrary => {
  const poses = collect(files, POSE);
  const sequences = collect(files, SEQUENCE);
  const posesById = valuesById(poses.entries);
  const find = poseFinder([], { library: posesById });
  const checked = [...sequences.entries].map(([id, { file, value }]) => ({
    id, value, problems: stepProblems(value.sections, find, placesIn(file.text)).map((problem) => ({ ...problem, file: file.path })),
  }));
  const counterposes = [...poses.entries.values()].flatMap(({ file, value }) =>
    counterposeProblems(value, find, placesIn(file.text)).map((problem) => ({ ...problem, file: file.path })));
  return {
    poses: posesById,
    poseEntries: poses.entries,
    sequences: new Map(checked.flatMap(({ id, value, problems }) => (problems.length === 0 ? [[id, value]] : []))),
    problems: [
      ...poses.problems,
      ...counterposes,
      ...sequences.problems,
      ...checked.flatMap(({ problems }) => problems),
      ...files
        .filter((file) => !isLibraryFile(file.path))
        .map(({ path }) => fileProblem(path, { code: 'no-library-file' })),
    ],
  };
};

/**
 * Build a library that has to be right as a whole. One problem in it is an
 * error, and the error lists all of them under the name of the library: with
 * two `trikonasana` files in it, no pose of it can be trusted.
 */
export const buildWholeLibrary = (files: readonly LibraryFile[], name: string): BuiltLibrary => {
  const library = buildLibrary(files);
  if (library.problems.length === 0) return library;
  throw new FormatError(name, library.problems);
};
