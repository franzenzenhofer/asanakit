import { Document, isCollection, isMap, isPair, isScalar, visit, type YAMLSeq } from 'yaml';
import type { BackupSpec } from './collection.js';
import type { FigureSpec, PoseSpec } from './schema.js';
import type { SectionSpec } from './sheet.js';
import type { Written } from './written-form.js';

/** Under these keys every entry is one line: a bone with its angles, a claim with its limit, a step with its breaths, an item of a list with its hash. */
const ONE_LINE_ENTRIES: ReadonlySet<unknown> =
  new Set<keyof FigureSpec | keyof PoseSpec | keyof SectionSpec | keyof BackupSpec>(['joints', 'aim', 'expect', 'steps', 'items']);

/** From here on JavaScript writes a number with an exponent. */
const EXPONENT_FROM = 1e21;

/** Every setting that shapes the text is given, so that no default of the YAML library decides about it. */
const DOCUMENT = { version: '1.2', schema: 'core', aliasDuplicateObjects: false, sortMapEntries: false } as const;
const TEXT = {
  blockQuote: 'literal',
  collectionStyle: 'any',
  defaultKeyType: 'PLAIN',
  defaultStringType: 'PLAIN',
  directives: false,
  doubleQuotedAsJSON: true,
  flowCollectionPadding: true,
  indent: 2,
  indentSeq: true,
  // Never break a line: where it breaks would be one more rule, and a changed word would move the rest.
  lineWidth: 0,
  minContentWidth: 0,
  // A key of more than 1,024 characters needs the question mark before it.
  simpleKeys: false,
  singleQuote: false,
  trailingComma: false,
} as const;

/**
 * Texts of several lines that the YAML library writes so that they come back as something else or not at all: one of
 * nothing but blanks, and any that stands in a map on one line.
 */
const needsQuotes = (value: unknown, around: readonly unknown[]): boolean =>
  typeof value === 'string' && value.includes('\n') && (value.trim() === '' || around.some((node) => isCollection(node) && node.flow === true));

/** Tags, landmarks, muscles, coordinates; not sentences. */
const isListOfWords = (list: YAMLSeq): boolean =>
  list.items.every((item) => isScalar(item) && !/\s/.test(String(item.value)));

const putEntriesOnOneLine = (collection: unknown): void => {
  if (!isCollection(collection)) return;
  for (const item of collection.items) {
    const entry = isPair(item) ? item.value : item;
    if (isMap(entry)) entry.flow = true;
  }
};

/** The one text of a written document: the same bytes on every machine and in every run. */
export const yamlText = (written: Written): string => {
  const document = new Document(written, DOCUMENT);
  visit(document, {
    Pair: (_key, pair) => {
      // Without quotes it is a merge key, which a document must not have. The value of an x- key may use it as a word.
      if (isScalar(pair.key) && pair.key.value === '<<') pair.key.type = 'QUOTE_DOUBLE';
      if (isScalar(pair.key) && ONE_LINE_ENTRIES.has(pair.key.value)) putEntriesOnOneLine(pair.value);
    },
    Seq: (_key, list) => {
      if (isListOfWords(list)) list.flow = true;
    },
    Scalar: (_key, scalar, around) => {
      const { value } = scalar;
      if (typeof value === 'number' && Math.abs(value) >= EXPONENT_FROM) scalar.value = BigInt(value);
      if (needsQuotes(value, around)) scalar.type = 'QUOTE_DOUBLE';
    },
  });
  return document.toString(TEXT);
};
