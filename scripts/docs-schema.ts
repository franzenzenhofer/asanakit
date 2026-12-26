/** What the published JSON Schema says about the fields of a map: kind, default and meaning, as table rows. */
import { jsonSchema, LANDMARK_IDS } from '@franzenzenhofer/asanakit-engine';
import { code, codes, table } from './docs-markdown.js';

export interface Node {
  readonly type?: string;
  readonly const?: string;
  readonly enum?: readonly string[];
  readonly default?: unknown;
  readonly description?: string;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minItems?: number;
  readonly anyOf?: readonly Node[];
  readonly oneOf?: readonly Node[];
  readonly items?: Node | false;
  readonly prefixItems?: readonly Node[];
  readonly properties?: Readonly<Record<string, Node>>;
  readonly required?: readonly string[];
  readonly $ref?: string;
  readonly $defs?: Readonly<Record<string, Node>>;
}

const poseFile = jsonSchema('pose') as Node;

/** A file of the kind `pose` holds a whole pose or a variation; the whole pose comes first. */
const wholePose = poseFile.anyOf?.[0];

const found = (node: Node | undefined, what: string): Node => {
  if (node === undefined) throw new Error(`the JSON Schema has no ${what}`);
  return node;
};

export const definition = (name: string): Node => found(poseFile.$defs?.[name], `definition "${name}"`);

export const poseProperty = (name: string): Node => found(wholePose?.properties?.[name], `pose property "${name}"`);

export const property = (node: Node, name: string): Node => found(node.properties?.[name], `property "${name}"`);

const isLandmarks = (words: readonly string[]): boolean => words.join() === LANDMARK_IDS.join();

/** Whole numbers without a limit end at the largest one a program can count to, which tells a reader nothing. */
const range = ({ minimum, maximum }: Node): string => {
  const end = maximum === Number.MAX_SAFE_INTEGER ? undefined : maximum;
  if (minimum !== undefined && end !== undefined) return `, ${minimum} to ${end}`;
  return minimum === undefined ? '' : `, at least ${minimum}`;
};

/** The kinds that the type alone says. */
const PLAIN: Readonly<Record<string, string>> = { boolean: 'true or false', string: 'text' };

/** The parts of a list of fixed length. A part that has a comma itself, as a range has, needs a stronger sign between them. */
const listed = (parts: readonly string[]): string => `[${parts.join(parts.some((part) => part.includes(',')) ? '; ' : ', ')}]`;

/** What holds other values: a list, a map, a choice or a pointer to a definition. Null for a plain value. */
const takesParts = (node: Node): string | null => {
  if (node.$ref !== undefined) return takes(definition(node.$ref.replace('#/$defs/', '')));
  if (node.prefixItems !== undefined) return listed(node.prefixItems.map(takes));
  if (node.anyOf !== undefined) return node.anyOf.map(takes).join(' or ');
  if (node.type === 'array') return `a list of ${takes(node.items || {})}`;
  return node.type === 'object' ? `a map of ${codes(Object.keys(node.properties ?? {}))}` : null;
};

export const takes = (node: Node): string => {
  if (node.const !== undefined) return code(node.const);
  if (node.enum !== undefined) return isLandmarks(node.enum) ? 'a landmark' : `one of ${codes(node.enum)}`;
  const known = takesParts(node) ?? PLAIN[node.type ?? ''];
  return known ?? `${node.type === 'integer' ? 'whole number' : 'number'}${range(node)}`;
};

const defaultOf = (map: Node, name: string): string => {
  if (map.required?.includes(name) === true) return 'must be given';
  const value = property(map, name).default;
  return value === undefined ? 'none' : code(JSON.stringify(value));
};

/** One row for each field of a map, in the order of the schema. `type` names the variant and stands in its own column. */
export const fieldRows = (map: Node): string[][] =>
  Object.entries(map.properties ?? {})
    .filter(([name]) => name !== 'type')
    .map(([name, node]) => [
      code(name), takes(node), defaultOf(map, name), node.description ?? '',
    ]);

export const FIELD_HEAD = ['Field', 'Takes', 'Default', 'Meaning'] as const;

export const fieldTable = (map: Node): string => table(FIELD_HEAD, fieldRows(map));

/** The variants of a list whose entries say what they are in `type`: props and annotations. */
export const variantsOf = (name: string): readonly { readonly type: string; readonly node: Node }[] =>
  (poseProperty(name).items || {}).oneOf?.map((node) => ({ type: found(node.properties?.['type'], 'type').const ?? '', node })) ?? [];

export const variantTable = (name: string): string =>
  table(
    ['Type', ...FIELD_HEAD],
    variantsOf(name).flatMap(({ type, node }) => fieldRows(node).map((row) => [code(type), ...row])),
  );
