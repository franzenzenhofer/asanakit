import { isAlias, isCollection, isMap, isNode, isScalar, type Document, type YAMLMap } from 'yaml';
import type { Fault, Path, Place } from './problem.js';
import { keyText, placeAt, type Lines } from './yaml-place.js';
import { syntaxFault } from './yaml-syntax.js';

/*
 * What YAML can do and a document must not (section 1 of the spec). The YAML library reads
 * most of it without a word: a tag turns 7 into "7", an anchor is gone after reading, and of
 * the keys 1 and "1" only the last is left.
 */

/**
 * Settings for reading. Keys that occur twice are found here, because the library compares them
 * before they are text. Its own error texts with a picture of the lines are not wanted.
 */
export const YAML_RULES = { version: '1.2', schema: 'core', uniqueKeys: false, prettyErrors: false } as const;

/** A fault and the place of it. A text that is empty has no line. */
export type PlacedFault = Fault & Place;

/** Where a node belongs: its path, and where in the text the entry starts that holds it. */
interface Spot {
  readonly path: Path;
  readonly offset: number;
}

const placed = (lines: Lines, { path, offset }: Spot, fault: Fault): PlacedFault => ({ ...fault, ...placeAt(lines, path, offset) });

/** Half of a character that needs two UTF-16 units. An escape such as "\ud800" makes one, and UTF-8 cannot hold it. */
const HALF_CHARACTER = /\p{Surrogate}/u;

/** What is wrong with the way a node is written, whatever its value is. */
const markFaults = (node: unknown): Fault[] => {
  if (isAlias(node)) return [{ code: 'alias' }];
  if (!isScalar(node) && !isCollection(node)) return [];
  return [
    ...(node.anchor === undefined ? [] : [{ code: 'anchor' } as const]),
    ...(node.tag === undefined ? [] : [{ code: 'tag' } as const]),
    ...(isScalar(node) && HALF_CHARACTER.test(String(node.value)) ? [{ code: 'half-character' } as const] : []),
  ];
};

/** What is wrong with a key that is a word, apart from standing twice. */
const wordFaults = (key: unknown, name: string): Fault[] => [
  ...markFaults(key),
  ...(name === '__proto__' ? [{ code: 'key-forbidden' } as const] : []),
  // In quotes it is a word like any other.
  ...(name === '<<' && isScalar(key) && key.type === 'PLAIN' ? [{ code: 'merge-key' } as const] : []),
];

const mapFaults = (map: YAMLMap, lines: Lines, spot: Spot): PlacedFault[] => {
  const firstLines = new Map<string, number>();
  return map.items.flatMap(({ key, value }) => {
    const offset = (isNode(key) ? key.range?.[0] : undefined) ?? spot.offset;
    if (isAlias(key)) return [placed(lines, { path: spot.path, offset }, { code: 'alias' })];
    if (isCollection(key)) return [placed(lines, { path: spot.path, offset }, { code: 'key-no-word' })];
    const name = keyText(key);
    const entry = { path: [...spot.path, name], offset };
    const firstLine = firstLines.get(name);
    if (firstLine === undefined) firstLines.set(name, lines.linePos(offset).line);
    const faults: Fault[] = [
      ...(firstLine === undefined ? [] : [{ code: 'key-twice', firstLine } as const]),
      ...wordFaults(key, name),
    ];
    return [...faults.map((fault) => placed(lines, entry, fault)), ...nodeFaults(value, lines, entry)];
  });
};

const nodeFaults = (node: unknown, lines: Lines, spot: Spot): PlacedFault[] => {
  const isEndless = isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value);
  const own: Fault[] = [...markFaults(node), ...(isEndless ? [{ code: 'not-finite' } as const] : [])];
  const faults = own.map((fault) => placed(lines, spot, fault));
  if (isMap(node)) return [...faults, ...mapFaults(node, lines, spot)];
  if (!isCollection(node)) return faults;
  return [...faults, ...node.items.flatMap((item, index) => nodeFaults(item, lines, {
    path: [...spot.path, index],
    offset: (isNode(item) ? item.range?.[0] : undefined) ?? spot.offset,
  }))];
};

/** Everything that keeps a text from being one plain map. Without a fault, `toJS` loses and changes nothing. */
export const yamlFaults = (document: Document.Parsed, lines: Lines): PlacedFault[] => {
  const { errors: [error], directives, contents } = document;
  const at = (offset: number): Spot => ({ path: [], offset });
  if (error?.code === 'MULTIPLE_DOCS') return [placed(lines, at(error.pos[0]), { code: 'several-documents' })];
  if (error !== undefined) {
    const { reason, offset } = syntaxFault(document, error);
    return [placed(lines, at(offset), { code: 'yaml-syntax', reason })];
  }
  const { version } = directives.yaml;
  if (version !== YAML_RULES.version) return [{ code: 'yaml-version', received: version, path: [] }];
  if (contents === null || (isScalar(contents) && contents.value === null)) return [{ code: 'empty-text', path: [] }];
  if (!isMap(contents)) return [placed(lines, at(contents.range[0]), { code: 'no-map' })];
  return nodeFaults(contents, lines, at(contents.range[0]));
};
