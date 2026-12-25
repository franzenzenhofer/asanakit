import { describe, expect, it } from 'vitest';
import { canonicalJson } from './canonical-json.js';

const bytesOf = (text: string): string => [...text].flatMap((char) =>
  encodeURIComponent(char).startsWith('%') ? encodeURIComponent(char).slice(1).toLowerCase().split('%') : [char.charCodeAt(0).toString(16)]).join(' ');

describe('canonicalJson, with the examples of RFC 8785', () => {
  it('writes the sample of section 3.2.2 as the bytes of section 3.2.4', () => {
    const sample: unknown = JSON.parse(String.raw`{
      "numbers": [333333333.33333329, 1E30, 4.50, 2e-3, 0.000000000000000000000000001],
      "string": "\u20ac$\u000F\u000aA'\u0042\u0022\u005c\\\"\/",
      "literals": [null, true, false]
    }`);
    expect(bytesOf(canonicalJson(sample))).toBe([
      '7b 22 6c 69 74 65 72 61 6c 73 22 3a 5b 6e 75 6c 6c 2c 74 72',
      '75 65 2c 66 61 6c 73 65 5d 2c 22 6e 75 6d 62 65 72 73 22 3a',
      '5b 33 33 33 33 33 33 33 33 33 2e 33 33 33 33 33 33 33 2c 31',
      '65 2b 33 30 2c 34 2e 35 2c 30 2e 30 30 32 2c 31 65 2d 32 37',
      '5d 2c 22 73 74 72 69 6e 67 22 3a 22 e2 82 ac 24 5c 75 30 30',
      '30 66 5c 6e 41 27 42 5c 22 5c 5c 5c 5c 5c 22 2f 22 7d',
    ].join(' '));
  });

  it('sorts keys by their UTF-16 code units, section 3.2.3', () => {
    const sample = {
      '\u20ac': 'Euro Sign', '\r': 'Carriage Return', '\ufb33': 'Hebrew Letter Dalet With Dagesh', 1: 'One',
      '\ud83d\ude00': 'Emoji: Grinning Face', '\u0080': 'Control', '\u00f6': 'Latin Small Letter O With Diaeresis',
    };
    expect(canonicalJson(sample).match(/[A-Z][\w: ]+/g)).toEqual([
      'Carriage Return', 'One', 'Control', 'Latin Small Letter O With Diaeresis', 'Euro Sign', 'Emoji: Grinning Face',
      'Hebrew Letter Dalet With Dagesh',
    ]);
  });

  it('sorts the maps inside lists and maps, and leaves the order of a list alone', () => {
    expect(canonicalJson({ b: [{ d: 1, c: 2 }, 'z', 'a'], a: { f: 1, e: -0 } })).toBe('{"a":{"e":0,"f":1},"b":[{"c":2,"d":1},"z","a"]}');
  });

  it.each([
    ['half a character', '\udead'], ['half a character in a key', { '\ud83d': 1 }], ['NaN', NaN], ['Infinity', [Infinity]],
  ])('refuses %s, sections 3.2.2.2 and 3.2.2.3', (_what, value) => {
    expect(() => canonicalJson(value)).toThrow('has no canonical form');
  });

  it('takes a character of two halves', () => expect(canonicalJson('🧘')).toBe('"🧘"'));
});
