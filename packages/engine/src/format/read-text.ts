import { isMap, LineCounter, parseDocument as readYaml, type Document } from 'yaml';
import { FormatError, problemOf } from './errors.js';
import type { Path, Place, Problem } from './problem.js';
import { FORMAT_VERSION } from './version.js';
import { placeIn, type Lines } from './yaml-place.js';
import { yamlFaults, YAML_RULES } from './yaml-rules.js';

/* From the text of one document to plain data that says it is in our format, and from a path in it back to its line. */

/** Finds the place of a path. A document that never was a text has paths and no lines. */
export type Locate = (path: Path) => Place;

export const withoutLines: Locate = (path) => ({ path });

/** A person mends a file from the top down. */
export const inOrder = (problems: readonly Problem[]): readonly Problem[] =>
  problems.toSorted((a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));

/** The YAML of a text, right or wrong, and the way from a path back to its line. */
export interface ReadLines {
  readonly yaml: Document.Parsed;
  readonly lines: Lines;
  readonly locate: Locate;
}

/** `linesBefore` is for a text that is a part of a file: its lines count in the whole file. */
export const readLines = (text: string, linesBefore = 0): ReadLines => {
  const counter = new LineCounter();
  const yaml = readYaml(text, { ...YAML_RULES, lineCounter: counter });
  const lines: Lines = {
    linePos: (offset) => {
      const { line, col } = counter.linePos(offset);
      return { line: line + linesBefore, col };
    },
  };
  return { yaml, lines, locate: (path) => placeIn(yaml, lines, path) };
};

/** The places in a text that is a good document, for a problem that shows only beside other documents. It reads the text when it is asked. */
export const placesIn = (text: string): Locate => (path) => readLines(text).locate(path);

/** The fields of a document, and the way from a path back to its line. */
export interface ReadText {
  readonly fields: Readonly<Record<string, unknown>>;
  readonly locate: Locate;
}

/** Another version is the only thing said about a file: we do not know what else would be right or wrong in it. */
const checkVersion = (received: unknown, name: string, locate: Locate): void => {
  if (received === FORMAT_VERSION) return;
  throw new FormatError(name, [problemOf({ code: 'wrong-version', received, allowed: FORMAT_VERSION }, locate(['asanakit']))]);
};

/** A field at the top of a text that may be broken further down. */
export const topField = ({ yaml: { contents } }: ReadLines, key: string): unknown => (isMap(contents) ? contents.get(key) : undefined);

export const fieldsIn = (read: ReadLines, name: string): ReadText => {
  const { yaml, lines, locate } = read;
  const version = topField(read, 'asanakit');
  // Before the text itself is judged, but only by a number: where the text is broken, a word may be a part of the next line.
  if (typeof version === 'number') checkVersion(version, name, locate);
  const faults = yamlFaults(yaml, lines);
  if (faults.length > 0) throw new FormatError(name, inOrder(faults.map((fault) => problemOf(fault, fault))));
  const fields = yaml.toJS() as Readonly<Record<string, unknown>>;
  checkVersion(fields['asanakit'], name, locate);
  return { fields, locate };
};
