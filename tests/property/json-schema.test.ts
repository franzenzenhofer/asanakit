import { DOCUMENT_KINDS, jsonSchema } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { checkerOf } from './json-schema.js';

type Row = readonly [what: string, schema: Readonly<Record<string, unknown>>, right: readonly unknown[], wrong: readonly unknown[]];

const NUMBER = { type: 'number' };

/** Every keyword that is known, with values on both sides of what it says. */
const ROWS: readonly Row[] = [
  ['type', { type: 'integer' }, [1, 1.0, -0], [1.5, '1', null, Infinity]],
  ['type, one of several', { type: ['boolean', 'null'] }, [true, null], [0, 'null', []]],
  ['type of a map and of a list', { type: 'object' }, [{}], [[], null]],
  ['const', { const: 3 }, [3], ['3', 4]],
  ['enum', { enum: ['up', 'down'] }, ['up'], ['Up', null]],
  ['anyOf', { anyOf: [{ const: 1 }, NUMBER] }, [1, 2], ['1']],
  ['oneOf', { oneOf: [{ const: 1 }, NUMBER] }, [2], [1, '1']],
  ['allOf', { allOf: [{ minimum: 1 }, { maximum: 2 }] }, [1, 2], [0, 3]],
  ['not', { not: { const: 1 } }, [2], [1]],
  ['if and then', { if: { minimum: 5 }, then: { maximum: 6 } }, [1, 6], [7]],
  ['minimum and maximum, of numbers only', { minimum: 0, maximum: 1 }, [0, 1, 'a', null], [-0.1, 1.1]],
  ['minLength, in characters', { minLength: 2 }, ['ab', '🧘🧘', 1], ['a', '🧘']],
  ['pattern', { pattern: '^[^\\u0000]*$' }, ['a\nb', '', 0], ['a\u0000b']],
  ['format beside its pattern', { format: 'date', pattern: '^\\d{4}-' }, ['2026-'], ['x']],
  ['minItems and maxItems', { minItems: 1, maxItems: 2 }, [[1], [1, 2], 'abc'], [[], [1, 2, 3]]],
  ['contains, once at least', { contains: { const: 1 } }, [[1], [1, 2, 1], 'a'], [[], [2]]],
  ['contains, as often as it says', { contains: { const: 1 }, minContains: 0, maxContains: 1 }, [[], [1, 2]], [[1, 1]]],
  ['uniqueItems, whatever the order of the keys', { uniqueItems: true }, [[1, '1'], []], [[1, 1], [{ a: 1, b: 2 }, { b: 2, a: 1 }], [0, -0]]],
  ['items', { items: NUMBER }, [[], [1, 2]], [[1, 'a']]],
  ['prefixItems, and items for the rest', { prefixItems: [NUMBER, { type: 'string' }], items: false }, [[1, 'a'], [1], []], [['a'], [1, 'a', 0]]],
  ['required', { required: ['a'] }, [{ a: null }, []], [{}, { b: 1 }]],
  ['required, of a name that every object has', { required: ['constructor'] }, [{ constructor: 1 }], [{}]],
  ['properties', { properties: { a: NUMBER } }, [{}, { a: 1, b: 'b' }], [{ a: 'a' }]],
  ['patternProperties', { patternProperties: { '^x-': NUMBER } }, [{ a: 'a', 'x-a': 1 }], [{ 'x-a': 'a' }]],
  ['additionalProperties', { properties: { a: {} }, patternProperties: { '^x-': {} }, additionalProperties: false }, [{ a: 1, 'x-a': 1 }], [{ b: 1 }]],
  ['$ref, also to itself', { $ref: '#/$defs/tree', $defs: { tree: { properties: { of: { $ref: '#/$defs/tree' } }, additionalProperties: false } } },
    [{ of: { of: {} } }], [{ of: { of: { by: 1 } } }]],
  ['$ref together with what stands beside it', { $ref: '#/$defs/a', maximum: 2, $defs: { a: NUMBER } }, [1], ['1', 3]],
];

describe('the checker of schemas knows', () => {
  it.each(ROWS)('%s', (_what, schema, right, wrong) => {
    const fits = checkerOf(schema);
    expect(right.filter((value) => !fits(value))).toEqual([]);
    expect(wrong.filter((value) => fits(value))).toEqual([]);
  });

  it.each(DOCUMENT_KINDS)('everything that the schema of a %s says', (kind) => {
    expect(checkerOf(jsonSchema(kind))({ asanakit: 3 })).toBe(false);
  });
});

describe('the checker refuses a schema', () => {
  /** A keyword counts wherever it stands: no document has to come to that place. */
  const deep = (schema: unknown): Readonly<Record<string, unknown>> =>
    ({ anyOf: [{}, { properties: { a: { items: { not: { if: {}, then: schema } } } } }] });

  it.each(['multipleOf', 'else', 'dependentRequired', 'exclusiveMinimum', 'maxLength', 'propertyNames', 'constructor'])('with %s', (keyword) => {
    const message = `the schema says "${keyword}"`;
    expect(() => checkerOf({ [keyword]: 1 })).toThrow(message);
    expect(() => checkerOf(deep({ [keyword]: 1 }))).toThrow(message);
    expect(() => checkerOf({ $defs: { nobody: { [keyword]: 1 } } })).toThrow(message);
  });

  it.each([
    [{ type: 'float' }, 'a type "float"'], [{ format: 'date' }, 'without a pattern'], [{ if: {} }, 'without the other'], [{ then: {} }, 'without the other'],
    [{ $ref: '#/$defs/a' }, 'no definition "a"'], [{ $ref: 'https://example.com/a' }, 'its own $defs'], [{ $schema: 'http://json-schema.org/draft-07/schema#' }, 'only draft 2020-12'],
    [{ not: { $defs: {} } }, 'says "$defs"'], [{ items: 'number' }, 'number is no schema'],
  ])('such as %j', (schema, message) => {
    expect(() => checkerOf(schema)).toThrow(message);
  });
});
