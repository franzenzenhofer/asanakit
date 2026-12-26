/** One way to write a text, cut up for comparing. */
export interface Spelling {
  readonly words: readonly string[];
  /** The text without spaces: from its first word on, from its second word on, and so forth. */
  readonly tails: readonly string[];
}

export interface Spellings {
  /** As it is written, without capitals, accents and punctuation. */
  readonly typed: Spelling;
  /** The same for every usual way to write the same sounds. */
  readonly sound: Spelling;
}

/**
 * Sanskrit has one spelling with accents and many without. Each line makes the usual ones equal, and the order counts.
 * English goes through the same lines, which does no harm, because both sides are folded.
 */
const SOUNDS: readonly (readonly [RegExp, string])[] = [
  [/w/g, 'v'], //                        shwanasana, śvānāsana
  [/y/g, 'i'], //                        marjariasana, mārjāryāsana
  [/([bcdgjkpstv])h+/g, '$1'], //        shirshasana, śīrṣāsana; chandra, candra; hastha, hasta; badda, baddha
  [/([bcdgjkpstv])r[iu](?![aeiou])/g, '$1r'], // vrikshasana, vrukshasana, vṛkṣāsana
  [/ee/g, 'i'], //                       veerasana, vīrāsana
  [/oo/g, 'u'], //                       koormasana, kūrmāsana
  [/(\p{L})\1+/gu, '$1'], //             utanasana, uttānāsana; taadaasana, tāḍāsana
  [/n(?=[bp])/g, 'm'], //                kunbhakasana, kumbhakāsana
  [/m(?=[cdfghjklqrstvxz])/g, 'n'], //   simhasana, sinhasana, siṃhāsana
];

const soundOf = (written: string): string => SOUNDS.reduce((text, [spelling, sound]) => text.replace(spelling, sound), written);

/** Warrior II, Warrior 2, Warrior two and Vīrabhadrāsana B are one stage of a pose. */
const STAGES: ReadonlyMap<string, string> = new Map([
  ['a', '1'], ['i', '1'], ['one', '1'],
  ['b', '2'], ['ii', '2'], ['two', '2'],
  ['c', '3'], ['iii', '3'], ['three', '3'],
  ['d', '4'], ['iv', '4'], ['four', '4'],
]);

/**
 * Letters of a text that count. The bundled names have at most 39, and nobody types more. Without an end, the work grows with
 * the square of the length, and one received asana with a name of 100,000 letters would stop the page for half a minute.
 */
const LONGEST = 300;

const wordsOf = (text: string): readonly string[] => text
  .slice(0, LONGEST)
  .normalize('NFKD')
  .replace(/[\p{M}'’ʼ`]/gu, '')
  .toLowerCase()
  .replace(/(\p{L})(?=\p{N})/gu, '$1 ')
  .match(/[\p{L}\p{N}]+/gu) ?? [];

/** "Cobra" and "Cobra Pose" are one name, and a stage is a number. A word that stands alone is what it is. */
const meaningOf = (words: readonly string[]): readonly string[] => {
  const naming = words.filter((word) => word !== 'pose');
  const kept = naming.length > 0 ? naming : words;
  return kept.map((word, i) => (i > 0 && i === kept.length - 1 ? STAGES.get(word) ?? word : word));
};

/** `write` gets the words joined, so a text gives the same result whether its words stand together or apart. */
const cut = (words: readonly string[], write: (text: string) => string): Spelling => ({
  words: words.map(write),
  tails: words.map((_, i) => write(words.slice(i).join(''))),
});

export const spellingsOf = (text: string): Spellings => {
  const words = wordsOf(text);
  return { typed: cut(words, (written) => written), sound: cut(meaningOf(words), soundOf) };
};
