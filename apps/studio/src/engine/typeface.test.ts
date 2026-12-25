import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACES, FAMILY } from './typeface.js';

const TOKENS = readFileSync(new URL('../../../../docs/design/tokens.css', import.meta.url), 'utf8');

const token = (name: string): string | undefined => new RegExp(`--${name}: ([^;]+);`).exec(TOKENS)?.[1];

describe('the typeface of the Studio', () => {
  it('has the family the design asks for', () => {
    expect(token('family')).toBe(`"${FAMILY}"`);
  });

  it('has an upright face for every weight of the design, and the italic of its Sanskrit', () => {
    const upright = FACES.filter(({ style }) => style === 'normal').map(({ weight }) => weight);
    expect(upright).toEqual([token('regular'), token('medium'), token('strong')]);
    expect(token('sanskrit')).toMatch(/^italic var\(--regular\)/);
    expect(FACES.filter(({ style }) => style === 'italic').map(({ weight }) => weight)).toEqual([token('regular')]);
  });

  it('takes each face from a file of its own', () => {
    expect(new Set(FACES.map(({ address }) => address)).size).toBe(FACES.length);
  });
});
