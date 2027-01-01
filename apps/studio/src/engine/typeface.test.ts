import { readFileSync } from 'node:fs';
import { create, type Font } from 'fontkit';
import { describe, expect, it } from 'vitest';
import { FONT } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';
import { BOOK, FACES, FAMILY, PAGE_FACE } from './typeface.js';

const TOKENS = readFileSync(new URL('../../../../docs/design/tokens.css', import.meta.url), 'utf8');

const token = (name: string): string | undefined => new RegExp(`--${name}: ([^;]+);`).exec(TOKENS)?.[1];

describe('the typeface of the Studio', () => {
  it('has the two families the design asks for', () => {
    expect(token('family')).toBe(`"${FAMILY}"`);
    expect(token('book')).toBe(`"${BOOK}"`);
  });

  it('has a face for every weight and style of the design, and no other', () => {
    const texts = [...TOKENS.matchAll(/--[\w-]+: (italic )?var\(--(regular|strong)\) calc.* var\(--(family|book)\);/g)];
    const asked = texts.map(([, italic, weight = '', family = '']) => `${family === 'book' ? BOOK : FAMILY} ${token(weight)} ${italic ? 'italic' : 'normal'}`);
    // The pages of a sheet are written with the italic of the first family.
    const faces = FACES.map(({ family, weight, style }) => `${family} ${weight} ${style}`);
    expect(faces.toSorted()).toEqual([...new Set([...asked, `${FAMILY} 400 italic`])].toSorted());
  });

  it('has every face the engine draws pages with, so none is shown in another weight than it was measured in', () => {
    const faces = [...FACES, PAGE_FACE].filter(({ family }) => family === FAMILY).map(({ weight, style }) => `${weight} ${style}`);
    expect(faces).toEqual(expect.arrayContaining(FONT.faces.map(({ weight, style }) => `${weight} ${style}`)));
  });

  it('takes each face from a file of its own', () => {
    expect(new Set([...FACES, PAGE_FACE].map(({ address }) => address)).size).toBe(FACES.length + 1);
  });
});

describe.each(['Regular', 'Italic'])('EB Garamond %s', (name) => {
  const font = create(readFileSync(new URL(`../../fonts/EBGaramond-${name}.ttf`, import.meta.url))) as Font;
  const missingIn = (text: string): string[] => [...new Set(text)].filter((character) => !font.hasGlyphForCodePoint(character.codePointAt(0) ?? 0));

  it('has the letters of Sanskrit in Latin script, small and capital, and the marks by themselves', () => {
    const letters = 'āīūṛṝḷḹēōṃṁḥṅñṇṭḍśṣ';
    expect(missingIn(`${letters}${letters.toUpperCase()}${letters.normalize('NFD')}`)).toEqual([]);
  });

  it('has every character of the asanas and sheets of the Library', () => {
    expect(missingIn(files.map(({ text }) => text).join('').replaceAll('\n', ''))).toEqual([]);
  });

  it('has the letters of a name in Greek, Russian, Polish, Turkish or Vietnamese', () => {
    expect(missingIn('ΆλφαΩ Йога Ёж Żółć Łódź ığİŞ Trần Nguyễn')).toEqual([]);
  });
});
