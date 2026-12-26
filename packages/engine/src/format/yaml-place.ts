import { isMap, isNode, isScalar, isSeq, type Document, type Pair, type YAMLMap } from 'yaml';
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

type Pairs = ReadonlyMap<string, Pair>;

/** The entries of a map by their keys. Of a key that is there twice the first one counts. */
const pairsOf = (map: YAMLMap): Pairs => new Map(map.items.toReversed().map((pair) => [keyText(pair.key), pair]));

const stepInto = (node: unknown, key: string | number, pairsIn: (map: YAMLMap) => Pairs): Step | undefined => {
  const pair = isMap(node) ? pairsIn(node).get(String(key)) : undefined;
  const item = isSeq(node) ? node.items[Number(key)] : undefined;
  const offset = offsetOf(pair?.key ?? item);
  return offset === undefined ? undefined : { node: pair?.value ?? item, offset };
};

export const placeAt = (lines: Lines, path: Path, offset: number): Place => {
  const { line, col } = lines.linePos(offset);
  return { path, line, column: col };
};

/**
 * Finds where a path is in the text. What is missing is looked for at the map it is missing in. Every map is gone through
 * once, because each of its keys can have a problem.
 */
export const placesOf = (document: Document.Parsed, lines: Lines): (path: Path) => Place => {
  const known = new Map<YAMLMap, Pairs>();
  const pairsIn = (map: YAMLMap): Pairs => {
    const pairs = known.get(map) ?? pairsOf(map);
    known.set(map, pairs);
    return pairs;
  };
  return (path) => {
    let step: Step = { node: document.contents, offset: offsetOf(document.contents) ?? 0 };
    for (const key of path) {
      const next = stepInto(step.node, key, pairsIn);
      if (next === undefined) break;
      step = next;
    }
    return placeAt(lines, path, step.offset);
  };
};
