import { isAlias, isCollection, isMap, isScalar, type Document, type YAMLMap } from 'yaml';

/*
 * What YAML can do and a document must not (section 1 of the spec). The YAML library reads
 * most of it without a word: a tag turns 7 into "7", an anchor is gone after reading, and of
 * the keys 1 and "1" only the last is left.
 */

/** Settings for reading. Keys that occur twice are found here, because the library compares them before they are text. */
export const YAML_RULES = { version: '1.2', schema: 'core', uniqueKeys: false } as const;

const at = (path: string, message: string): string => `${path === '' ? '(root)' : path}: ${message}`;

const inside = (path: string, key: string | number): string => (path === '' ? String(key) : `${path}.${key}`);

/** What is wrong with the way a node is written, whatever its value is. */
const markProblems = (node: unknown, path: string): string[] => {
  if (isAlias(node)) return [at(path, 'aliases (*name) are not allowed; write the value itself')];
  if (!isScalar(node) && !isCollection(node)) return [];
  return [
    ...(node.anchor === undefined ? [] : [at(path, 'anchors (&name) are not allowed')]),
    ...(node.tag === undefined ? [] : [at(path, 'tags (!name) are not allowed')]),
  ];
};

const mapProblems = (map: YAMLMap, path: string): string[] => {
  const seen = new Set<string>();
  return map.items.flatMap(({ key, value }) => {
    if (isAlias(key)) return markProblems(key, path);
    if (isCollection(key)) return [at(path, 'a key must be a word, not a list or a map')];
    // The text the key has once the document is plain data.
    const name = String((isScalar(key) ? key.value as string | number | boolean | null : null) ?? '');
    const place = inside(path, name);
    const isTwice = seen.has(name);
    seen.add(name);
    return [
      ...markProblems(key, place),
      ...(isTwice ? [at(place, 'this key is given twice')] : []),
      ...(name === '__proto__' ? [at(place, 'this key is not allowed')] : []),
      // In quotes it is a word like any other.
      ...(name === '<<' && isScalar(key) && key.type === 'PLAIN'
        ? [at(place, 'merge keys (<<) are not allowed; write the entries themselves')] : []),
      ...nodeProblems(value, place),
    ];
  });
};

const nodeProblems = (node: unknown, path: string): string[] => {
  const marks = markProblems(node, path);
  if (isMap(node)) return [...marks, ...mapProblems(node, path)];
  if (isCollection(node)) return [...marks, ...node.items.flatMap((item, index) => nodeProblems(item, inside(path, index)))];
  const isEndless = isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value);
  return isEndless ? [...marks, at(path, 'every number must be finite')] : marks;
};

/** Everything that keeps a text from being one plain map. Without a problem, `toJS` loses and changes nothing. */
export const yamlProblems = ({ errors: [error], directives, contents }: Document.Parsed): string[] => {
  if (error?.code === 'MULTIPLE_DOCS') return [at('', 'there are several documents in this text, and only one can be read')];
  // Only the first: the others follow from it.
  if (error !== undefined) return [at('', error.message)];
  const { version } = directives.yaml;
  if (version !== YAML_RULES.version) return [at('', `the file says it is YAML ${version}; a document is YAML ${YAML_RULES.version}`)];
  if (contents === null || (isScalar(contents) && contents.value === null)) return [at('', 'the text is empty')];
  if (!isMap(contents)) return [at('', 'a document is a map of keys and values, and this is none')];
  return nodeProblems(contents, '');
};
