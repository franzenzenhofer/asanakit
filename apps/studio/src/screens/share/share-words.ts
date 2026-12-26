/** What the share dialog says about a parcel. */
import type { Included, TextField } from '../../engine/included.js';
import type { Parcel } from '../../share/parcel.js';
import { countWords, kindWord } from '../words.js';

const TEXTS: Readonly<Record<TextField, string>> = {
  description: 'description',
  footer: 'the line at the foot of the page',
  label: 'own names for steps',
  cues: 'cues',
  cautions: 'cautions',
  modifications: 'other ways to do it',
  annotations: 'words on the figure',
  references: 'books',
  source: 'source',
};

export const notesWords = (notes: number): string => (notes === 0 ? 'no notes' : countWords(notes, 'note'));

/** The line of the design. A single asana is not counted. */
export const countsWords = ({ kind, asanas, own, notes }: Included): string | undefined => {
  if (kind === 'pose') return undefined;
  const others = own.length === 0 ? [] : [`${own.length} of them not in the Library`];
  return [countWords(asanas, 'asana'), ...others, notesWords(notes)].join(', ');
};

interface Listed extends Pick<Parcel, 'file'> {
  readonly included: Pick<Included, 'own' | 'parents' | 'people' | 'texts'>;
}

/** The number of all is in the line above, and forty names would push the rest off the screen. */
const NAMED = 6;

const firstNames = (names: readonly string[]): readonly string[] =>
  (names.length <= NAMED ? names : [...names.slice(0, NAMED), `and ${names.length - NAMED} more`]);

/** Everything else that goes along, each with what it is. The id is in the name of the file, and it may hold an earlier name. */
export const includedRows = ({ included: { own, parents, people, texts }, file }: Listed): readonly (readonly [string, string])[] => {
  const rows: readonly (readonly [string, readonly string[]])[] = [
    ['Not in the Library', firstNames(own)],
    ['Made from', parents],
    ['People named', people],
    ['Also written in it', texts.map((field) => TEXTS[field])],
    ['Name of the file', 'name' in file ? [file.name] : []],
  ];
  return rows.filter(([, items]) => items.length > 0).map(([what, items]) => [what, items.join(', ')] as const);
};

/** Nothing when it can leave this device in neither way. */
export const readersWords = ({ included: { kind }, link, file }: Parcel): string | undefined => {
  if ('fault' in link && 'fault' in file) return undefined;
  const way = 'link' in link ? 'link' : 'file';
  return `The whole ${kindWord(kind)} is inside the ${way}. Anyone who has the ${way} can read it.`;
};

/** Why one of the two ways is not there. */
export const whyNotWords = ({ included: { kind }, link, file }: Parcel): string | undefined => {
  const tooLarge = 'fault' in link ? `This ${kindWord(kind)} is too large for a link.` : undefined;
  if (!('fault' in file)) return tooLarge && `${tooLarge} Use the file instead.`;
  const { count } = file.fault;
  const noFile = `The drawing${count === 1 ? '' : 's'} of ${countWords(count, 'asana')} ${count === 1 ? 'is' : 'are'} not on this device, so there is no file`;
  return tooLarge === undefined ? `${noFile}. Use the link instead.` : `${tooLarge} ${noFile} either.`;
};
