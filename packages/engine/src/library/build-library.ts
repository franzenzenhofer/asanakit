import {
  isVariation,
  parseAnyPose,
  parseSheet,
  FormatError,
  placesIn,
  problemOf,
  type AnyPose,
  type Fault,
  type PoseSpec,
  type Problem,
  type SheetSpec,
} from '../format/index.js';
import {
  baseChange, changedReferences, counterposeProblems, poseFinder, resolveInLibrary, wholePose, type PoseLibrary, type ReadFrom,
} from '../sheet/index.js';

/** One file of a library: where it came from and what it says. */
export interface LibraryFile {
  readonly path: string;
  readonly text: string;
}

/** A problem and the path of the file it is in. */
export type LibraryProblem = Problem & { readonly file: string };

export interface Library {
  readonly poses: ReadonlyMap<string, PoseSpec>;
  /** Every sheet carries its poses whole, so it can be drawn, copied and taken out of the library as it is. */
  readonly sheets: ReadonlyMap<string, SheetSpec>;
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
  /** The poses as their files say them, variations among them: where the base of a variation is looked up. */
  readonly posesAsWritten: ReadonlyMap<string, AnyPose>;
  /** The sheets as their files say them, which only name the poses of the library. */
  readonly sheetsAsWritten: ReadonlyMap<string, LibraryEntry<SheetSpec>>;
  readonly problems: readonly LibraryProblem[];
}

interface FileKind<T> {
  readonly name: string;
  readonly pattern: RegExp;
  readonly parse: (text: string, path: string) => T;
}

const POSE: FileKind<AnyPose> = { name: 'pose', pattern: /\.pose\.(ya?ml|json)$/, parse: parseAnyPose };
const SHEET: FileKind<SheetSpec> = { name: 'sheet', pattern: /\.sheet\.(ya?ml|json)$/, parse: parseSheet };

/** Whether a file belongs in a library, by its name. */
export const isLibraryFile = (path: string): boolean => POSE.pattern.test(path) || SHEET.pattern.test(path);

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

const readFrom = ({ path, text }: LibraryFile): ReadFrom => ({ name: path, locate: placesIn(text) });

/** Every pose whole. A variation without a base cannot be drawn: it is left out. */
const resolved = ({ entries, problems }: Collected<AnyPose>): Collected<PoseSpec> => {
  const find = poseFinder({ library: valuesById(entries) });
  const whole = new Map<string, LibraryEntry<PoseSpec>>();
  const unresolved: LibraryProblem[] = [];
  for (const [id, { file, value }] of entries) {
    try {
      whole.set(id, { file, value: wholePose(value, find, readFrom(file)) });
    } catch (error) {
      unresolved.push(...problemsOf(error, file.path));
    }
  }
  return { entries: whole, problems: [...problems, ...unresolved] };
};

/** Every sheet with its poses in it. One that names a pose nobody has, or a step that cannot be drawn, is left out. */
const withPoses = ({ entries, problems }: Collected<SheetSpec>, library: PoseLibrary): Collected<SheetSpec> => {
  const drawable = new Map<string, LibraryEntry<SheetSpec>>();
  const found: LibraryProblem[] = [];
  for (const [id, { file, value }] of entries) {
    try {
      const { sheet, problems: doubts } = resolveInLibrary(value, library, readFrom(file));
      drawable.set(id, { file, value: sheet });
      found.push(...doubts.map((problem) => ({ ...problem, file: file.path })));
    } catch (error) {
      found.push(...problemsOf(error, file.path));
    }
  }
  return { entries: drawable, problems: [...problems, ...found] };
};

/**
 * Turn the text of pose and sheet files into a library. It reads no disk, so
 * it runs the same in a browser and in Node, and it reports every problem at
 * once. A sheet with a step that cannot be drawn cannot be practised: it is left out.
 * A pose with a counterpose nobody has can still be drawn, so it stays.
 *
 * Variations come out as whole poses and sheets with their poses, whatever the order of the files. A hash of a base or of
 * a pinned pose is not compared here, because that cannot be done at once: `readLibrary` does it.
 */
export const buildLibrary = (files: readonly LibraryFile[]): BuiltLibrary => {
  const written = collect(files, POSE);
  const poses = resolved(written);
  const [posesById, posesAsWritten] = [valuesById(poses.entries), valuesById(written.entries)];
  const writtenSheets = collect(files, SHEET);
  const sheets = withPoses(writtenSheets, { poses: posesById, posesAsWritten });
  const find = poseFinder({ library: posesById });
  const counterposes = [...poses.entries.values()].flatMap(({ file, value }) =>
    counterposeProblems(value, find, placesIn(file.text)).map((problem) => ({ ...problem, file: file.path })));
  return {
    poses: posesById,
    poseEntries: poses.entries,
    posesAsWritten,
    sheets: valuesById(sheets.entries),
    sheetsAsWritten: writtenSheets.entries,
    problems: [
      ...poses.problems,
      ...counterposes,
      ...sheets.problems,
      ...files
        .filter((file) => !isLibraryFile(file.path))
        .map(({ path }) => fileProblem(path, { code: 'no-library-file' })),
    ],
  };
};

/** Every variation that was made for another content of its base than the library has. */
const changedBases = async ({ posesAsWritten, poseEntries }: BuiltLibrary): Promise<LibraryProblem[]> => {
  const found = await Promise.all([...poseEntries].map(async ([id, { file }]) => {
    const written = posesAsWritten.get(id);
    if (written === undefined || !isVariation(written)) return [];
    const base = poseEntries.get(written.extends.id)?.value;
    const problems = base === undefined ? [] : await baseChange(written, base, placesIn(file.text));
    return problems.map((problem) => ({ ...problem, file: file.path }));
  }));
  return found.flat();
};

/** Every sheet that was made with another content of a pose than the library has. */
const changedPoses = async (library: BuiltLibrary): Promise<LibraryProblem[]> => {
  const drawable = [...library.sheetsAsWritten].filter(([id]) => library.sheets.has(id));
  const found = await Promise.all(drawable.map(async ([, { file, value }]) =>
    (await changedReferences(value, library, readFrom(file))).map((problem) => ({ ...problem, file: file.path }))));
  return found.flat();
};

const refuseProblems = (name: string, problems: readonly LibraryProblem[]): void => {
  if (problems.length > 0) throw new FormatError(name, problems);
};

/**
 * Build a library that has to be right as a whole. One problem in it is an
 * error, and the error lists all of them under the name of the library: with
 * two `trikonasana` files in it, no pose of it can be trusted.
 *
 * It is for files that are published as one unit, like the bundled ones, whose variations and sheets name a pose without its hash.
 */
export const buildWholeLibrary = (files: readonly LibraryFile[], name: string): BuiltLibrary => {
  const library = buildLibrary(files);
  refuseProblems(name, library.problems);
  return library;
};

/** The same for files from anywhere: a base or a pinned pose with another hash than the file says is a problem too. */
export const readLibrary = async (files: readonly LibraryFile[], name: string): Promise<BuiltLibrary> => {
  const library = buildLibrary(files);
  refuseProblems(name, [...library.problems, ...await changedBases(library), ...await changedPoses(library)]);
  return library;
};
