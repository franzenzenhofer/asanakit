import { isMap, isSeq } from 'yaml';
import type { OwnDocument, PosesByHash } from './bundle-hash.js';
import { compareWithList, withLostList, withoutList, type Contents, type Damaged, type Entry, type Header } from './bundle-list.js';
import type { BackupSpec, CollectionSpec } from './collection.js';
import { DOCUMENT_KINDS, type AnyDocumentInput } from './document-kinds.js';
import { FormatError, problemOf } from './errors.js';
import { documentIn } from './parse.js';
import type { Problem } from './problem.js';
import { fieldsIn, inOrder, readLines, topField, type Locate } from './read-text.js';
import { serializeDocument } from './serialize.js';
import { placeAt } from './yaml-place.js';

/*
 * Several documents in one text, section 13 of the spec: a shared collection, or the backup of everything. It is plain
 * YAML that any text editor opens. A damaged document costs itself and no other one.
 */

export interface Bundle {
  /** The first document, if it lists the others: a collection that is shared, or a backup. */
  readonly header?: CollectionSpec | BackupSpec;
  /**
   * The documents that belong to somebody, in the order of the file. When the header is damaged nobody knows which ones only
   * came along, so all of them are here, and an id can be there twice.
   */
  readonly documents: readonly OwnDocument[];
  /**
   * Poses that only came along, because a document of the file names them by hash: the base of a variation in the version
   * it was made from. They are nobody's own, and may have the id of a pose in `documents`.
   */
  readonly carried: PosesByHash;
  /** Everything that is wrong, from the top of the file down. */
  readonly problems: readonly Problem[];
}

/** One document of a text with several. */
interface Part {
  readonly text: string;
  readonly linesBefore: number;
  /** Its number, counted from 1. The only document of a text has none. */
  readonly number?: number;
}

/**
 * Where YAML starts a new document, whatever stands before it: a `---` at the very start of a line cannot be a part of a
 * text, not even in quotes. An indented one is. The YAML library reads on to the next quote when one is missing, and would
 * lose the documents in between; cut here first, a mistake ends with its own document.
 */
const MARKER = /(?<=\n)---(?=[ \t\r\n]|$)/g;

/** Comments and `%YAML` may stand before the line `---` of the first document. */
const isBeforeFirst = (text: string): boolean => text.split('\n').every((line) => /^\s*([#%].*)?$/.test(line));

const partsOf = (text: string): readonly Part[] => {
  const markers = [...text.matchAll(MARKER)].map(({ index }) => index);
  const cuts = markers.filter((index, position) => position > 0 || !isBeforeFirst(text.slice(0, index)));
  let linesBefore = 0;
  return [0, ...cuts].map((start, index) => {
    const part = { text: text.slice(start, cuts[index]), linesBefore, ...(cuts.length === 0 ? {} : { number: index + 1 }) };
    linesBefore += part.text.split('\n').length - 1;
    return part;
  });
};

/** YAML would end a document with it. Between the documents of a file there is one sign only, and it is `---`. */
const END_MARK = /^\.\.\.(?=[ \t\r\n]|$)/gm;

const endMarks = ({ text, linesBefore, number }: Part): Problem[] => {
  if (number === undefined) return [];
  return [...text.matchAll(END_MARK)].map(({ index }) =>
    problemOf({ code: 'end-mark' }, { document: number, path: [], line: linesBefore + text.slice(0, index).split('\n').length, column: 1 }));
};

/**
 * A document that says it is in another version of the format, with whatever word. One that says nothing is only damaged. The
 * version of a pose inside it is not the one of the document.
 */
const isOtherVersion = (problem: Problem): boolean =>
  problem.code === 'wrong-version' && problem.path.length === 1 && problem.received !== undefined && problem.received !== null;

/** The same problem with its place in the whole file. An empty document has no line of its own, so it gets the one it starts on. */
const inPart = (problem: Problem, { number }: Part, locate: Locate): Problem => {
  // The version of the first document is the one of the file.
  if (number === undefined || (number === 1 && isOtherVersion(problem))) return problem;
  const { path, line, column } = problem;
  return problemOf(problem, { ...(line === undefined || column === undefined ? locate(path) : { path, line, column }), document: number });
};

const saysVersion = (text: string): boolean => {
  const { yaml: { contents } } = readLines(text);
  return isMap(contents) && contents.has('asanakit');
};

/** Whether a file is made of documents of asanakit, right or wrong and of any version. */
export const isDocumentFile = (text: string): boolean => partsOf(text).some((part) => saysVersion(part.text));

/**
 * Whether a text is a document of asanakit or holds one: right or wrong, of any version, and however it is written. A text
 * that only has the word in it is none, such as a message around a link. YAML gives up on a document with a greeting before
 * it, so its lines are read one by one too.
 */
export const isDocumentText = (text: string): boolean =>
  isDocumentFile(text) || text.split('\n').some((line) => line.includes('asanakit') && saysVersion(line));

/** The hash of the base that a map names in `extends`. */
const baseHash = (node: unknown): unknown => (isMap(node) ? node.getIn(['extends', 'hash']) : undefined);

/** Every hash by which a document names a pose, as far as it can still be read. */
const namedHashes = (contents: unknown): ReadonlySet<unknown> => {
  const poses = isMap(contents) ? contents.get('poses') : undefined;
  const entries = isSeq(poses) ? poses.items : [];
  return new Set([baseHash(contents), ...entries.flatMap((entry) => [baseHash(entry), isMap(entry) ? entry.get('hash') : undefined])]);
};

type Reading = { readonly entry: Entry } | { readonly damaged: Damaged };

const readPart = (part: Part): Reading => {
  const read = readLines(part.text, part.linesBefore);
  const { yaml, lines, locate } = read;
  try {
    const document = documentIn(fieldsIn(read, ''), '', DOCUMENT_KINDS);
    const { number } = part;
    const locateInFile: Locate = (path) => ({ ...locate(path), ...(number === undefined ? {} : { document: number }) });
    return { entry: { number: number ?? 1, document, locate: locateInFile } };
  } catch (error) {
    if (!(error instanceof FormatError)) throw error;
    const atStart: Locate = (path) => placeAt(lines, path, yaml.range[0]);
    const problems = error.problems.map((problem) => inPart(problem, part, atStart));
    return { damaged: { names: namedHashes(yaml.contents), kind: topField(read, 'kind'), id: topField(read, 'id'), problems } };
  }
};

/** Then nothing of the file is read in part: whatever wrote it wrote all of it in that version. */
const otherVersion = (first: Reading | undefined): Problem | undefined =>
  (first !== undefined && 'damaged' in first ? first.damaged.problems.find(isOtherVersion) : undefined);

const isHeader = (entry: Entry): entry is Header => entry.document.kind === 'backup' || entry.document.kind === 'collection';

/** What stands first and cannot be read was the list, unless it says that it is a pose or a sheet. */
const isLostList = ({ kind }: Damaged): boolean => kind !== 'pose' && kind !== 'sheet';

const contentsOf = async (first: Reading | undefined, entries: readonly Entry[], damaged: readonly Damaged[]): Promise<Contents> => {
  if (first !== undefined && 'damaged' in first && isLostList(first.damaged)) return withLostList(entries);
  const [header, ...others] = entries;
  if (first === undefined || !('entry' in first) || header === undefined || !isHeader(header)) return withoutList(entries);
  return compareWithList(header, others, damaged);
};

/**
 * Reads a text with one document or several. It never throws for what is in the text: what can be read is returned, and
 * everything else is a problem with the number of its document and its line in the whole file.
 */
export const readBundle = async (text: string): Promise<Bundle> => {
  const parts = partsOf(text);
  const readings = parts.map(readPart);
  const [first] = readings;
  const refused = otherVersion(first);
  if (refused !== undefined) return { documents: [], carried: new Map(), problems: [refused] };
  const damaged = readings.flatMap((reading) => ('damaged' in reading ? [reading.damaged] : []));
  const { documents, carried, problems } = await contentsOf(first, readings.flatMap((reading) => ('entry' in reading ? [reading.entry] : [])), damaged);
  return {
    ...(first !== undefined && 'entry' in first && isHeader(first.entry) ? { header: first.entry.document } : {}),
    documents,
    carried,
    problems: inOrder([...parts.flatMap(endMarks), ...damaged.flatMap((part) => part.problems), ...problems]),
  };
};

/**
 * The text of these documents, in this order. A collection or a backup that lists the others comes first. Bases that
 * variations name by hash belong into the file too, best at its end; `readBundle` tells what a file lacks.
 */
export const writeBundle = (documents: readonly AnyDocumentInput[]): string => {
  const isBackup = documents[0]?.kind === 'backup';
  const misplaced = documents.slice(1).find(({ kind }) => kind === 'backup' || (kind === 'collection' && !isBackup));
  if (misplaced !== undefined) throw new Error(`a ${misplaced.kind} must be the first document of its file`);
  return documents.map(serializeDocument).join('---\n');
};
