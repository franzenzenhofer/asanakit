/** What an asana says about itself, as the fields of the editor write it. */
import { DRISHTIS, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { BREATH_WORDS } from './step-words.js';

type Base = PoseSpecInput | undefined;

/** The keys that are a choice out of a few. */
export type ChoiceDetail = 'breath' | 'drishti' | 'difficulty';

/** In a list of choices: the asana says nothing about it. */
const UNSAID = 'unsaid';

interface Offer {
  readonly value: string;
  readonly label: string;
}

/** What nobody can see and no file can hold comes along with some pasted texts. */
const INVISIBLE = /[\p{Cc}\uFFFE\uFFFF]+/gu;

const plain = (line: string): string => line.replace(INVISIBLE, ' ').trim();

/**
 * With this value, or with the one of the base when it is empty: a variation says only what differs, so it cannot say that
 * something of its base is missing. Without a base the key goes.
 */
const withDetail = <Key extends 'sanskrit' | 'cues' | ChoiceDetail>(asana: PoseSpecInput, key: Key, value: PoseSpecInput[Key], base: Base): PoseSpecInput => {
  const said = value ?? base?.[key];
  if (said !== undefined) return { ...asana, [key]: said };
  // Without a key that may be missing it is still an asana. The compiler loses that on the way through a list.
  return Object.fromEntries(Object.entries(asana).filter(([name]) => name !== key)) as unknown as PoseSpecInput;
};

export const withSanskrit = (asana: PoseSpecInput, text: string, base: Base): PoseSpecInput => {
  const name = plain(text);
  return withDetail(asana, 'sanskrit', name === '' ? undefined : name, base);
};

/** One cue on each line. */
export const withCues = (asana: PoseSpecInput, text: string, base: Base): PoseSpecInput => {
  const cues = text.split(/\r\n|\r|\n/).map(plain).filter((cue) => cue !== '');
  return withDetail(asana, 'cues', cues.length === 0 ? undefined : cues, base);
};

export const cuesText = ({ cues = [] }: PoseSpecInput): string => cues.join('\n');

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const offersOf = (words: Readonly<Record<string, string>>): readonly Offer[] =>
  Object.entries(words).map(([value, label]) => ({ value, label: capital(label) }));

const OFFERS: Readonly<Record<ChoiceDetail, readonly Offer[]>> = {
  breath: offersOf(BREATH_WORDS),
  drishti: offersOf(DRISHTIS),
  difficulty: [1, 2, 3, 4, 5].map((level) => ({ value: `${level}`, label: `Level ${level}` })),
};

export const chosenDetail = (asana: PoseSpecInput, key: ChoiceDetail): string => `${asana[key] ?? UNSAID}`;

/** All values. The one of the base says so, and only where the base says nothing can this asana say nothing either. */
export const detailChoices = (key: ChoiceDetail, base: Base): readonly Offer[] => {
  const original = base?.[key];
  if (base === undefined || original === undefined) return [{ value: UNSAID, label: 'Not said' }, ...OFFERS[key]];
  return OFFERS[key].map(({ value, label }) => ({ value, label: value === `${original}` ? `${label}, as in ${base.name}` : label }));
};

export const withChoice = (asana: PoseSpecInput, key: ChoiceDetail, value: string, base: Base): PoseSpecInput => {
  if (value === UNSAID) return withDetail(asana, key, undefined, base);
  return withDetail(asana, key, (key === 'difficulty' ? Number(value) : value) as PoseSpecInput[ChoiceDetail], base);
};
