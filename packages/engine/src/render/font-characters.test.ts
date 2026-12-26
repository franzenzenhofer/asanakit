import { describe, expect, test } from 'vitest';
import { requireCharacters } from './font-characters.js';

describe('the characters of the bundled font', () => {
  test('are enough for Sanskrit, for the languages of Europe and for the signs of a sheet', () => {
    expect(() => requireCharacters(['Vṛkṣāsana, ā ī ū ṝ ḷ ṅ ñ ṭ ḍ ṇ ś ṣ ḥ ṃ', 'Größe, Łódź, Ελλάδα, Привет', '5 × 30″ → „links“ … €', ''])).not.toThrow();
  });

  test('hold for a letter and its accent written apart too', () => {
    expect(() => requireCharacters(['Vṛkṣāsana'.normalize('NFD')])).not.toThrow();
  });

  test('that are missing are named in one error, each once, with the texts that need them', () => {
    expect(() => requireCharacters(['Tree', '木 and 木', '🧘 at 山', '木 and 木'])).toThrow(
      new Error('The font Source Sans 3 has no character "木" (U+6728), "🧘" (U+1F9D8), "山" (U+5C71). Change the text: "木 and 木", "🧘 at 山"'),
    );
  });

  test('that nobody can see are named by their number', () => {
    expect(() => requireCharacters(['a\u200db'])).toThrow('(U+200D)');
  });
});
