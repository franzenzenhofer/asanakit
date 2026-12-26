import { expect, it } from 'vitest';
import { knownAs } from './known.js';

const [A, B, C] = (['a', 'b', 'c'] as const).map((letter) => `sha256:${letter.repeat(64)}` as const) as [`sha256:${string}`, `sha256:${string}`, `sha256:${string}`];
const own = { hash: A, earlierHashes: [B] };

it.each([
  ['something new', C, { own: undefined, library: undefined }, undefined],
  ['the same as mine', A, { own, library: undefined }, { place: 'my-work', as: 'same' }],
  ['one that mine was before', B, { own, library: undefined }, { place: 'my-work', as: 'older' }],
  ['another one than mine', C, { own, library: undefined }, { place: 'my-work', as: 'other' }],
  ['the one of the Library', C, { own: undefined, library: C }, { place: 'library', as: 'same' }],
  ['another one than the Library has', C, { own: undefined, library: B }, { place: 'library', as: 'other' }],
  ['mine before the one of the Library', A, { own, library: C }, { place: 'my-work', as: 'same' }],
] as const)('knows %s', (_, hash, here, known) => {
  expect(knownAs(hash, here)).toEqual(known);
});
