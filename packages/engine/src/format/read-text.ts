import { isMap, isScalar, LineCounter, parseDocument as readYaml, type Document } from 'yaml';
import { FormatError, problemOf } from './errors.js';
import type { Path, Place, Problem } from './problem.js';
import { FORMAT_VERSION } from './version.js';
import { placesOf, type Lines } from './yaml-place.js';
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
  readonly text: string;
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
  return { text, yaml, lines, locate: placesOf(yaml, lines) };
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

/** On one line, and a quote that opens is closed there. */
const WHOLE_WORD = /^(?:".*"|'.*'|[^"'\s].*)$/;

/**
 * The version as far as it is sure while the text may be broken further down. What goes on in the next line, or to a later
 * quote, may be a part of something else. Undefined when nothing is sure, or when there is none.
 */
const sureVersion = ({ text, yaml: { contents } }: ReadLines): unknown => {
  const node = isMap(contents) ? contents.get('asanakit', true) : undefined;
  if (!isScalar(node)) return undefined;
  const [start, end] = node.range ?? [0, 0];
  return WHOLE_WORD.test(text.slice(start, end)) ? node.value ?? undefined : undefined;
};

export const fieldsIn = (read: ReadLines, name: string): ReadText => {
  const { yaml, lines, locate } = read;
  // Before the text itself is judged: what is right or wrong in another version nobody here knows.
  const version = sureVersion(read);
  if (version !== undefined) checkVersion(version, name, locate);
  const faults = yamlFaults(yaml, lines);
  if (faults.length > 0) throw new FormatError(name, inOrder(faults.map((fault) => problemOf(fault, fault))));
  const fields = yaml.toJS() as Readonly<Record<string, unknown>>;
  checkVersion(fields['asanakit'], name, locate);
  return { fields, locate };
};
