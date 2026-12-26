import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT } from '@franzenzenhofer/asanakit-engine';
import { FACES, FAMILY, PAGE_FACE } from './typeface.js';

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

  it('has every face the engine draws pages with, so none is shown in another weight than it was measured in', () => {
    const faces = [...FACES, PAGE_FACE].map(({ weight, style }) => `${weight} ${style}`);
    expect(faces).toEqual(expect.arrayContaining(FONT.faces.map(({ weight, style }) => `${weight} ${style}`)));
  });

  it('takes each face from a file of its own', () => {
    expect(new Set([...FACES, PAGE_FACE].map(({ address }) => address)).size).toBe(FACES.length + 1);
  });
});
