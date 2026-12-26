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
  counterposeProblems, lookUpAtOnce, lookUpInLibrary, poseFinder, putTogether, referencesOf, withBase, type Look, type PoseLibrary, type ReadFrom,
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

/** The pose files and the sheet files of a library, each file read alone. */
interface Written {
  readonly files: readonly LibraryFile[];
  readonly poses: Collected<AnyPose>;
  readonly sheets: Collected<SheetSpec>;
}

const readFiles = (files: readonly LibraryFile[]): Written => ({ files, poses: collect(files, POSE), sheets: collect(files, SHEET) });

/** What was looked up for the documents of a library, by their ids. */
type Looks<T> = ReadonlyMap<string, T>;

/** `lookUpAtOnce`, or `lookUpInLibrary` with its answer still to come. */
type LookUp<T> = (...input: Parameters<typeof lookUpAtOnce>) => T;

/** Asks for the base of every variation. */
const basesOf = <T>({ poses: { entries } }: Written, lookUp: LookUp<T>): [string, T][] => {
  const posesAsWritten = valuesById(entries);
  return [...posesAsWritten].flatMap(([id, pose]): [string, T][] => (isVariation(pose)
    ? [[id, lookUp({ as: 'base', id: pose.extends.id, hash: pose.extends.hash, path: ['extends'] }, {}, { poses: new Map(), posesAsWritten })]]
    : []));
};

/** Asks for everything that the list of every sheet names. */
const listsOf = <T>({ sheets: { entries } }: Written, library: PoseLibrary, lookUp: LookUp<T>): [string, (T | undefined)[]][] =>
  [...entries].map(([id, { value }]) =>
    [id, referencesOf(value).map((reference) => (reference === undefined ? undefined : lookUp(reference, value, library)))]);

/** Every pose whole. A variation without a base cannot be drawn: it is left out. */
const resolved = ({ entries, problems }: Collected<AnyPose>, bases: Looks<Look>): Collected<PoseSpec> => {
  const whole = new Map<string, LibraryEntry<PoseSpec>>();
  const unresolved: LibraryProblem[] = [];
  for (const [id, { file, value }] of entries) {
    try {
      whole.set(id, { file, value: isVariation(value) ? withBase(value, bases.get(id), readFrom(file)) : value });
    } catch (error) {
      unresolved.push(...problemsOf(error, file.path));
    }
  }
  return { entries: whole, problems: [...problems, ...unresolved] };
};

/** Every sheet with its poses in it. One that names a pose nobody has, or a step that cannot be drawn, is left out. */
const withPoses = ({ entries, problems }: Collected<SheetSpec>, library: PoseLibrary, lists: Looks<readonly (Look | undefined)[]>): Collected<SheetSpec> => {
  const drawable = new Map<string, LibraryEntry<SheetSpec>>();
  const found: LibraryProblem[] = [];
  for (const [id, { file, value }] of entries) {
    try {
      const { sheet, problems: doubts } = putTogether(value, lists.get(id) ?? [], library, readFrom(file));
      drawable.set(id, { file, value: sheet });
      found.push(...doubts.map((problem) => ({ ...problem, file: file.path })));
    } catch (error) {
      found.push(...problemsOf(error, file.path));
    }
  }
  return { entries: drawable, problems: [...problems, ...found] };
};

const libraryOf = (written: Written, poses: Collected<PoseSpec>): PoseLibrary =>
  ({ poses: valuesById(poses.entries), posesAsWritten: valuesById(written.poses.entries) });

const built = (written: Written, poses: Collected<PoseSpec>, sheets: Collected<SheetSpec>): BuiltLibrary => {
  const posesById = valuesById(poses.entries);
  const find = poseFinder({ library: posesById });
  const counterposes = [...poses.entries.values()].flatMap(({ file, value }) =>
    counterposeProblems(value, find, placesIn(file.text)).map((problem) => ({ ...problem, file: file.path })));
  return {
    poses: posesById,
    poseEntries: poses.entries,
    posesAsWritten: valuesById(written.poses.entries),
    sheets: valuesById(sheets.entries),
    sheetsAsWritten: written.sheets.entries,
    problems: [
      ...poses.problems,
      ...counterposes,
      ...sheets.problems,
      ...written.files
        .filter((file) => !isLibraryFile(file.path))
        .map(({ path }) => fileProblem(path, { code: 'no-library-file' })),
    ],
  };
};

/**
 * Turn the text of pose and sheet files into a library. It reads no disk, so
 * it runs the same in a browser and in Node, and it reports every problem at
 * once. A sheet with a step that cannot be drawn cannot be practised: it is left out.
 * A pose with a counterpose nobody has can still be drawn, so it stays.
 *
 * Variations come out as whole poses and sheets with their poses, whatever the order of the files. A hash of a base or of
 * a pinned pose cannot be compared at once, so here it is a problem: `readLibrary` reads files that have one.
 */
export const buildLibrary = (files: readonly LibraryFile[]): BuiltLibrary => {
  const written = readFiles(files);
  const poses = resolved(written.poses, new Map(basesOf(written, lookUpAtOnce)));
  const library = libraryOf(written, poses);
  return built(written, poses, withPoses(written.sheets, library, new Map(listsOf(written, library, lookUpAtOnce))));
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

const allOf = async <T>(asked: readonly (readonly [string, Promise<T>])[]): Promise<Looks<T>> =>
  new Map(await Promise.all(asked.map(async ([id, answer]) => [id, await answer] as const)));

/** The same for files from anywhere: where one names a base or a pinned pose by its hash, that exact pose is taken, or none. */
export const readLibrary = async (files: readonly LibraryFile[], name: string): Promise<BuiltLibrary> => {
  const written = readFiles(files);
  const poses = resolved(written.poses, await allOf(basesOf(written, lookUpInLibrary)));
  const library = libraryOf(written, poses);
  const lists = listsOf(written, library, lookUpInLibrary).map(([id, list]) => [id, Promise.all(list.map(async (look) => look))] as const);
  const whole = built(written, poses, withPoses(written.sheets, library, await allOf(lists)));
  refuseProblems(name, whole.problems);
  return whole;
};
