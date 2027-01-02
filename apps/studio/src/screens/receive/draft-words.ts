/** What Import says about the drafts of a backup. */
import type { DraftsPlan } from '../../remix/drafts-import.js';
import type { Outcome } from '../../remix/import.js';
import { countWords } from '../words.js';
import { resultWords } from './words.js';

const namesOf = (drafts: readonly { readonly name: string }[]): string => drafts.map(({ name }) => `'${name}'`).join(', ');

const comingWords = (drafts: readonly { readonly name: string }[]): string =>
  `${countWords(drafts.length, 'draft')} ${drafts.length === 1 ? 'comes' : 'come'} with it: ${namesOf(drafts)}.`;

const keptWords = (drafts: readonly { readonly name: string }[]): string =>
  `This device keeps its own ${drafts.length === 1 ? 'draft' : 'drafts'} of ${namesOf(drafts)}. The backup has ${drafts.length === 1 ? 'another one' : 'others'}.`;

const unreadableWords = (count: number): string =>
  `${countWords(count, 'draft')} in this backup cannot be read and ${count === 1 ? 'is' : 'are'} left out. The file has ${count === 1 ? 'it' : 'them'} as stored, so keep the file.`;

/** A sentence for each thing that there is to say. */
export const draftsPlanWords = ({ comes, kept, unreadable }: DraftsPlan): readonly string[] => [
  ...(comes.length === 0 ? [] : [comingWords(comes)]), ...(kept.length === 0 ? [] : [keptWords(kept)]), ...(unreadable === 0 ? [] : [unreadableWords(unreadable)]),
];

/** After everything was stored. */
export const draftsResultWords = (count: number): readonly string[] => (count === 0 ? [] : [`${countWords(count, 'draft')} ${count === 1 ? 'is' : 'are'} here too.`]);

/** The end of an Import. `more` is about the settings and the drafts: when they alone came, "Nothing was changed" would be wrong. */
export const endWords = (outcomes: readonly Outcome[], more: readonly string[]): string =>
  [...(more.length > 0 && outcomes.every((outcome) => outcome === 'left') ? [] : [resultWords(outcomes)]), ...more].join(' ');

/** In place of the plan, when all sheets and asanas are here already. */
export const onlyNewWords = ({ settings, drafts }: { readonly settings: boolean; readonly drafts: boolean }): string =>
  `Only ${[...(settings ? ['the settings'] : []), ...(drafts ? ['the drafts'] : [])].join(' and ')} are new here.`;
