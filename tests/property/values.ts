import * as fc from 'fast-check';

/*
 * The single values of a document: numbers, texts, days, and what other programs keep in it. Ordinary values are as
 * frequent as strange ones, because most faults need two ordinary things that meet.
 */

/** The limits a schema gives a number. */
export interface Limits {
  readonly min: number;
  readonly max: number;
}

export type Numbers = (limits: Limits) => fc.Arbitrary<number>;

/** The number as a file holds it: at most six decimals and no negative zero, section 12 of the spec. */
const asInAFile = (value: number): number => Number(value.toFixed(6)) + 0;

/** Millionths up to a thousand on both sides: angles, lengths and places as people write them. */
const MILLIONTHS = 1e9;

/** Zero, one and the limits themselves, where a comparison is wrong by one step or a sign gets lost. */
const landmarksOfRange = ({ min, max }: Limits): fc.Arbitrary<number> =>
  fc.constantFrom(...[min, max, 0, 1, -1, 90, -90, 180, -180].filter((value) => value >= min && value <= max && Number.isFinite(value)));

const between = ({ min, max }: Limits): fc.Arbitrary<number> =>
  fc.double({ noNaN: true, noDefaultInfinity: true, min: Math.max(min, -Number.MAX_VALUE), max: Math.min(max, Number.MAX_VALUE) });

/** Whole numbers and numbers with six decimals. Nothing is lost when they are written. */
export const fileNumbers: Numbers = ({ min, max }) => {
  const [low, high] = [Math.ceil(Math.max(min * 1e6, -MILLIONTHS)), Math.floor(Math.min(max * 1e6, MILLIONTHS))];
  return fc.oneof(
    { weight: 3, arbitrary: fc.integer({ min: Math.ceil(low / 1e6), max: Math.floor(high / 1e6) }) },
    { weight: 3, arbitrary: fc.integer({ min: low, max: high }).map((value) => value / 1e6 + 0) },
    { weight: 2, arbitrary: landmarksOfRange({ min, max }) },
    { weight: 1, arbitrary: between({ min, max }).map(asInAFile) },
  );
};

/** Every number a program can put into a document, with more digits than a file keeps, and with a negative zero. */
export const anyNumbers: Numbers = (limits) => fc.oneof(fileNumbers(limits), between(limits));

/** What a careless reader or writer of YAML takes for something else, and letters that come in two spellings. */
const FRAGMENTS = [
  ': ', ' #', '- ', '\n', '\n\n', '\r\n', '\r', '\t', ' ', '  ', '"', "'", '\\', ',', '[', '}', '|', '>', '&a', '*a', '!', '%', '@', '`', '---', '...',
  'null', '~', 'true', 'no', '7', '-0', '1e3', '0x1F', '.inf', '2026-12-25', '<<', '=', '?', '\u0000', '\u0007', '\u001b', '\u0085', '\u00a0', '\u2028', '\ufeff',
  'Paścimottānāsana', 'Vṛkṣāsana', 'ā'.normalize('NFD'), 'ṣ'.normalize('NFD'), 'वृक्षासन', '木のポーズ', '🧘🏽‍♀️', '🌳', 'Tree pose', 'left knee',
] as const;

/** Any text of whole characters. Half of a character, which UTF-16 allows, has no canonical form and is no text. */
export const texts: fc.Arbitrary<string> = fc
  .array(fc.oneof(fc.constantFrom(...FRAGMENTS), fc.string({ unit: 'binary', maxLength: 6 }), fc.string({ maxLength: 8 })), { maxLength: 4 })
  .map((parts) => parts.join(''));

/** The days a file can name, as `YYYY-MM-DD`. */
export const days: fc.Arbitrary<string> = fc
  .date({ min: new Date('0000-01-01'), max: new Date('9999-12-31'), noInvalidDate: true })
  .map((date) => date.toISOString().slice(0, 10));

/** The one word that is no key, section 1 of the spec: JavaScript gives it a meaning of its own. */
const isKey = (word: string): boolean => word !== '__proto__';

const keys = texts.filter(isKey);

/** What another program may keep under a key of its own: any plain data. */
const { data } = fc.letrec<{ data: unknown }>((tie) => ({
  data: fc.oneof(
    { maxDepth: 2, withCrossShrink: true },
    fc.oneof(fc.constant(null), fc.boolean(), texts, fileNumbers({ min: -Infinity, max: Infinity }), fc.double({ noNaN: true, noDefaultInfinity: true })),
    fc.array(tie('data'), { maxLength: 3 }),
    fc.dictionary(keys, tie('data'), { maxKeys: 3, noNullPrototype: true }),
  ),
}));

/** The keys of other programs in one map, mostly none. */
export const foreignKeys: fc.Arbitrary<Readonly<Record<string, unknown>>> = fc.oneof(
  { weight: 9, arbitrary: fc.constant({}) },
  { weight: 1, arbitrary: fc.dictionary(texts.map((text) => `x-${text}`), data, { minKeys: 1, maxKeys: 2, noNullPrototype: true }) },
);
