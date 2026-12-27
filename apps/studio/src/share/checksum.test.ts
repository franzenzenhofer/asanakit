import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { assertNothingFollows } from './checksum.js';

describe('what follows a packed text', () => {
  it.each(['', 'Tree', 'Vṛkṣāsana '.repeat(20_000)])('is nothing when the text was packed alone', (text) => {
    expect(() => assertNothingFollows(deflateSync(text), Buffer.from(text))).not.toThrow();
  });

  it.each([[0], [0, 0, 0], [1, 2, 3, 4, 5]])('is refused, whatever it is', (...more) => {
    expect(() => assertNothingFollows(Buffer.concat([deflateSync('Tree'), Buffer.from(more)]), Buffer.from('Tree'))).toThrow('there is more');
  });
});
