import { describe, expect, it } from 'vitest';
import { spellingsOf } from './spelling.js';

const sound = (text: string): string | undefined => spellingsOf(text).sound.tails[0];

describe('two spellings of one sound are equal', () => {
  it.each([
    ['accents left out', 'Vīrabhadrāsana', 'virabhadrasana'],
    ['accents typed as characters of their own', 'Vīrabhadrāsana', 'Vīrabhadrāsana'.normalize('NFD')],
    ['ś and ṣ', 'Śīrṣāsana', 'shirshasana'],
    ['c and ch', 'Candrāsana', 'chandrasana'],
    ['ch and chh', 'Chāyāsana', 'chhayasana'],
    ['ṛ as ri', 'Vṛkṣāsana', 'vrikshasana'],
    ['ṛ as ru', 'Vṛkṣāsana', 'vrukshasana'],
    ['ñ, ṅ and ṇ', 'Piñcha Aṅga Koṇa', 'pincha anga kona'],
    ['ṃ as n', 'Siṃhāsana', 'sinhasana'],
    ['m as n before p and b', 'Kumbhaka', 'kunbhaka'],
    ['v and w', 'Śvānāsana', 'shwanasana'],
    ['y and i', 'Mārjāryāsana', 'marjariasana'],
    ['an h that is not heard', 'Baddha Hasta', 'badda hastha'],
    ['doubled letters', 'Uttānāsana', 'utanasana'],
    ['long vowels written twice', 'Kūrmāsana', 'koormaasana'],
    ['a long i after r', 'Marīcyāsana', 'mareechyasana'],
    ['words written together', 'Adho Mukha', 'adhomukha'],
    ['words with a hyphen', 'Adho Mukha', 'Adho-Mukha'],
    ['asana as a word of its own', 'Padmāsana', 'padma asana'],
    ['an apostrophe', "Child's Pose", 'Childs Pose'],
    ['a curly apostrophe', "Child's Pose", 'Child’s Pose'],
    ['the word pose', 'Cobra', 'cobra pose'],
  ])('%s: %s, %s', (_rule, one, other) => {
    expect(sound(one)).toBe(sound(other));
  });

  it.each([
    ['I', '1', 'A', 'one'], ['II', '2', 'B', 'two'], ['III', '3', 'C', 'three'], ['IV', '4', 'D', 'four'],
  ])('stage %s, %s, %s and %s', (roman, digit, letter, spoken) => {
    expect(sound(`Warrior ${roman}`)).toBe(sound(`warrior ${spoken}`));
    expect(sound(`Warrior ${roman}`)).toBe(sound(`warrior ${digit}`));
    expect(sound(`Warrior ${roman} Pose`)).toBe(sound(`warrior ${letter}`));
    expect(sound(`Warrior ${roman}`)).toBe(sound(`warrior${digit}`));
  });
});

describe('two asanas stay two', () => {
  it.each([
    ['Virāsana', 'Vīrabhadrāsana'], ['Balāsana', 'Bakāsana'], ['Mālāsana', 'Halāsana'], ['Nāvāsana', 'Śavāsana'],
    ['Tāḍāsana', 'Daṇḍāsana'], ['Warrior I', 'Warrior II'], ['Matsyāsana', 'Matsyendrāsana'],
  ])('%s, %s', (one, other) => {
    expect(sound(one)).not.toBe(sound(other));
  });
});

it('a word that is all there is stays: the letter a and the word pose', () => {
  expect(sound('a')).toBe('a');
  expect(sound('pose')).toBe('pose');
});

it('a name in another script keeps its letters', () => {
  expect(spellingsOf('Дерево 2').typed.words).toEqual(['дерево', '2']);
});
