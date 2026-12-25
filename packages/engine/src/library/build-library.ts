import {
  parsePose,
  parseSequence,
  PoseParseError,
  type PoseSpec,
  type SequenceSpec,
} from '../format/index.js';

/** One file of a library: where it came from and what it says. */
export interface LibraryFile {
  readonly path: string;
  readonly text: string;
}

export interface LibraryProblem {
  readonly path: string;
  readonly message: string;
}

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

const problemsOf = (error: unknown, path: string): LibraryProblem[] => {
  if (!(error instanceof PoseParseError)) throw error;
  return error.problems.map((message) => ({ path, message }));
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
      else problems.push({ path, message: `duplicate ${kind.name} id "${value.id}", already used by ${first.file.path}` });
    } catch (error) {
      problems.push(...problemsOf(error, path));
    }
  }
  return { entries, problems };
};

const valuesById = <T>(entries: ReadonlyMap<string, LibraryEntry<T>>): Map<string, T> =>
  new Map([...entries].map(([id, { value }]) => [id, value]));

/** The poses a sequence names that are not there, each once. */
const missingPoses = (sequence: SequenceSpec, poses: ReadonlyMap<string, unknown>): string[] => {
  const named = sequence.sections.flatMap((section) => section.steps.map((step) => step.pose));
  return [...new Set(named)].filter((id) => !poses.has(id));
};

/**
 * Turn the text of pose and sequence files into a library. It reads no disk, so
 * it runs the same in a browser and in Node, and it reports every problem at
 * once. A sequence that names an unknown pose cannot be practised: it is left out.
 */
export const buildLibrary = (files: readonly LibraryFile[]): BuiltLibrary => {
  const poses = collect(files, POSE);
  const sequences = collect(files, SEQUENCE);
  const complete = [...sequences.entries].filter(([, { value }]) => missingPoses(value, poses.entries).length === 0);
  return {
    poses: valuesById(poses.entries),
    poseEntries: poses.entries,
    sequences: valuesById(new Map(complete)),
    problems: [
      ...poses.problems,
      ...sequences.problems,
      ...[...sequences.entries.values()].flatMap(({ file, value }) =>
        missingPoses(value, poses.entries).map((id) => ({ path: file.path, message: `names unknown pose "${id}"` })),
      ),
      ...files
        .filter((file) => !isLibraryFile(file.path))
        .map(({ path }) => ({ path, message: 'neither a pose file nor a sequence file' })),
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
  throw new PoseParseError(name, library.problems.map(({ path, message }) => `${path}: ${message}`));
};
