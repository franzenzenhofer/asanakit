/** Which characters the bundled font can draw: without a font file and without a browser. */
import { FONT_CHARACTERS } from './font-widths.js';
import { FONT } from './font.js';

const isInFont = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return FONT_CHARACTERS.some(([first, last]) => code >= first && code <= last);
};

/** Also for a character that nobody can see. */
const nameOf = (character: string): string =>
  `"${character}" (U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')})`;

const missingIn = (text: string): readonly string[] => [...text.normalize('NFC')].filter((character) => !isInFont(character));

/**
 * For an output that takes the bundled font and no other. A character that the font lacks would be an empty box there or
 * nothing at all, so it is an error, and the one error names all of them. Every face of the font has the same characters.
 */
export const requireCharacters = (texts: readonly string[]): void => {
  const missing = new Set(texts.flatMap(missingIn));
  if (missing.size === 0) return;
  const needed = new Set(texts.filter((text) => missingIn(text).length > 0));
  const quoted = [...needed].map((text) => `"${text}"`).join(', ');
  throw new Error(`The font ${FONT.family} has no character ${[...missing].map(nameOf).join(', ')}. Change the text: ${quoted}`);
};
