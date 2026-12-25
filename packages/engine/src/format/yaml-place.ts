import { isMap, isNode, isScalar, isSeq, type Document } from 'yaml';
import type { Path, Place } from './problem.js';

/** Knows on which line of the file a place of the text is. */
export interface Lines {
  linePos(offset: number): { readonly line: number; readonly col: number };
}

/** The text a key has once the document is plain data. */
export const keyText = (key: unknown): string => String((isScalar(key) ? key.value as string | number | boolean | null : null) ?? '');

/** A node of a document, and where it is given: an entry of a map at its key. */
interface Step {
  readonly node: unknown;
  readonly offset: number;
}

const offsetOf = (node: unknown): number | undefined => (isNode(node) ? node.range?.[0] : undefined);

const stepInto = (node: unknown, key: string | number): Step | undefined => {
  const pair = isMap(node) ? node.items.find((item) => keyText(item.key) === String(key)) : undefined;
  const item = isSeq(node) ? node.items[Number(key)] : undefined;
  const offset = offsetOf(pair?.key ?? item);
  return offset === undefined ? undefined : { node: pair?.value ?? item, offset };
};

export const placeAt = (lines: Lines, path: Path, offset: number): Place => {
  const { line, col } = lines.linePos(offset);
  return { path, line, column: col };
};

/** Where a path is in the text. What is missing is looked for at the map it is missing in. */
export const placeIn = (document: Document.Parsed, lines: Lines, path: Path): Place => {
  let step: Step = { node: document.contents, offset: offsetOf(document.contents) ?? 0 };
  for (const key of path) {
    const next = stepInto(step.node, key);
    if (next === undefined) break;
    step = next;
  }
  return placeAt(lines, path, step.offset);
};
