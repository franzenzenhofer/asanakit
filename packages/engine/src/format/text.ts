import { z } from 'zod';

/*
 * The one rule for every text of the format. A picture is SVG, SVG is XML, and XML 1.0 has no way to say these characters,
 * not even as an escape: production 2 of https://www.w3.org/TR/xml/#charsets. The reader refuses halves of characters before.
 */

const NOT_IN_XML = '\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\uFFFE\\uFFFF';

/** A text without a character that XML cannot hold. */
export const TEXT_PATTERN = new RegExp(`^[^${NOT_IN_XML}]*$`);

const isForbidden = (character: string): boolean => !TEXT_PATTERN.test(character);

/** The first character that breaks the rule, by its number, such as `U+000B`. */
export const forbiddenCharacter = (text: string): string => {
  const found = [...text].find(isForbidden) ?? '';
  return `U+${(found.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`;
};

export const textSchema = z.string().regex(TEXT_PATTERN);

/** A text that says something. */
export const filledTextSchema = z.string().min(1).regex(TEXT_PATTERN);
