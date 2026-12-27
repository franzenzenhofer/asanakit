/** What the receive screen and Import say. Every sentence about a trouble ends with the one thing that helps. */
import type { ReceiveFault } from '../../engine/received.js';
import type { SeveralDocuments } from '../../engine/received-file.js';
import { receivedName } from '../../remix/copy.js';
import type { Choice, Incoming, Item, Outcome, Question } from '../../remix/import.js';
import type { SettingsPlan } from '../../remix/settings-import.js';
import type { Answer } from '../../store/follow.js';
import type { LinkFault } from '../../share/codec.js';
import type { FileFault } from '../../share/given.js';
import { settingsWords, whyRefusedWords } from '../settings/words.js';
import { countWords, dayWords, kindWord, notLoadedWords, unreadableWords } from '../words.js';

export type Refusal = LinkFault | FileFault | ReceiveFault;

const ASK_AGAIN = 'Ask for it to be sent again.';

type Sentences = { readonly [Code in Refusal['code']]: (fault: Extract<Refusal, { readonly code: Code }>) => string };

const missingWords = (asana: string): string => `This sheet uses the asana '${asana}' and does not bring its drawing, so it is not opened. ${ASK_AGAIN}`;

const formatWords = ({ problems }: Extract<Refusal, { readonly code: 'format' }>): string => {
  const missing = problems.find((problem) => problem.code === 'pose-not-in-sheet');
  if (missing !== undefined) return missingWords(missing.received);
  // The first mistake is enough to know what happened, and there is always one.
  const reason = problems.slice(0, 1).map(({ message }) => message).join('');
  return `Studio cannot open this as a sheet or an asana. ${ASK_AGAIN} The reason: ${reason}`;
};

const baseWords = ({ name, base }: { readonly name: string; readonly base: string }): string =>
  `'${name}' is a variation of the asana '${base}', and that is not here as it was then, so nothing is opened. ${ASK_AGAIN}`;

const SENTENCES: Sentences = {
  'other-form': () => 'This is no link to a sheet or an asana of this Studio. Ask for a new link.',
  earlier: () => 'This was made with an earlier asanakit and cannot be opened here. Ask for a new one.',
  newer: () => 'This was made with a newer Studio than this one. Load the page again to get the newer Studio.',
  damaged: () => 'A part of this link is missing or was changed on the way. Copy the whole link again.',
  'too-large': () => 'There is more in this link than in any link of Studio, so it is not opened. Ask for the file.',
  'file-too-large': () => 'This is larger than any file of Studio, so it was not opened. Choose another file.',
  'file-unreadable': () => 'The browser could not read this file. Choose it again.',
  'file-letters': () => 'This file is not saved as UTF-8, so some letters in it cannot be read. Ask for a link, or for the file from Studio.',
  'no-document': () => 'There is no sheet and no asana in this. Choose the file or copy the link that was sent to you.',
  format: formatWords,
  'pose-not-pinned': ({ pose }) => missingWords(pose),
  'base-not-pinned': baseWords,
  'base-missing': baseWords,
  'base-changed': baseWords,
  'base-is-variation': baseWords,
  'not-loaded': ({ names }) => notLoadedWords(names),
};

export const refusalWords = (fault: Refusal): string => (SENTENCES[fault.code] as (given: Refusal) => string)(fault);

/** What happens to one object, or what is asked about it. */
export const decisionWords = ({ kind, name, decision }: Pick<Item, 'kind' | 'name' | 'decision'>): string => {
  const thing = kindWord(kind);
  if (decision.way === 'add') return 'New';
  if (decision.way === 'add-beside') return `The Library has another version of this ${thing}. This one is kept beside it as '${receivedName(name)}'.`;
  if (decision.way === 'replace') return `This is a later version of your ${thing}, and takes its place.`;
  if (decision.way === 'ask') {
    return decision.question === 'newer'
      ? `You have another version of this ${thing}, received and never changed.` : `You have another version of this ${thing} in My work.`;
  }
  if ('object' in decision) return unreadableWords(decision.object);
  const place = decision.place === 'library' ? 'the Library' : 'My work';
  return decision.why === 'same' ? `This ${thing} is in ${place}.` : `You have a newer version of this ${thing} in ${place}.`;
};

/** What stands beside mine: the version of somebody else, or my own from the backup. */
export const theirWords = (from: Incoming['from']): { readonly title: string; readonly place: string; readonly take: string } =>
  (from === 'backup'
    ? { title: 'In the backup', place: 'in the backup', take: 'Take the one from the backup' }
    : { title: 'Theirs', place: 'in theirs', take: 'Take theirs' });

interface Asking {
  readonly question: Question;
  readonly name: string;
  readonly from: Incoming['from'];
}

/** An answer, and what follows from it. */
export const choiceWords = (choice: Choice, { question, name, from }: Asking): { readonly label: string; readonly note: string } => {
  if (choice === 'keep-both') return { label: 'Keep both', note: `This one is called '${receivedName(name)}'.` };
  if (choice === 'keep-mine') return { label: 'Keep mine', note: 'Nothing is changed.' };
  return { label: question === 'newer' ? 'Replace' : theirWords(from).take, note: 'Yours stays under Earlier versions.' };
};

/** After a single object was stored, or left out. */
export const storedWords = ({ kind, name }: Pick<Item, 'kind' | 'name'>, outcome: Outcome): string => {
  const thing = kindWord(kind);
  if (outcome === 'added') return `This ${thing} is in My work.`;
  if (outcome === 'beside') return `This ${thing} is in My work as '${receivedName(name)}'. The other one stays as it is.`;
  if (outcome === 'replaced') return `This ${thing} is in My work now. The one before it stays under Earlier versions.`;
  return `Nothing was changed. Your ${thing} stays as it is.`;
};

const ORDER = ['added', 'replaced', 'beside', 'left'] as const satisfies readonly Outcome[];

type OutcomeWords = { readonly [One in Outcome]: (count: number) => string };

const counted = (outcomes: readonly Outcome[], words: OutcomeWords): string => {
  const parts = ORDER.flatMap((one) => {
    const count = outcomes.filter((outcome) => outcome === one).length;
    return count === 0 ? [] : [words[one](count)];
  });
  return parts.join(', ');
};

const PLAN: OutcomeWords = {
  added: (count) => `${count} to add`, replaced: (count) => `${count} to replace`, beside: (count) => `${count} to keep beside another version`, left: (count) => `${count} left as it is here`,
};
const RESULT: OutcomeWords = {
  added: (count) => `${count} added`, replaced: (count) => `${count} replaced`, beside: (count) => `${count} kept beside another version`, left: (count) => `${count} left as it was`,
};

/** What Import does with the choices as they are now. */
export const planWords = (outcomes: readonly Outcome[], unopened: number): string => {
  const cannot = unopened === 0 ? '' : ` ${unopened} cannot be opened and ${unopened === 1 ? 'is' : 'are'} left out.`;
  if (outcomes.every((outcome) => outcome === 'left')) return `Nothing to import.${cannot}`;
  return `${counted(outcomes, PLAN)}.${cannot}`;
};

export const resultWords = (outcomes: readonly Outcome[]): string =>
  (outcomes.every((outcome) => outcome === 'left') ? 'Nothing was changed.' : `${counted(outcomes, RESULT)}.`);

export const fileTitle = ({ backupFrom, documents }: Pick<SeveralDocuments, 'backupFrom' | 'documents'>, now = new Date()): string => {
  if (backupFrom !== undefined) return `Backup made ${dayWords(`${backupFrom}T12:00:00`, now)}`;
  const collection = documents.find(({ kind }) => kind === 'collection');
  if (collection !== undefined) return collection.name;
  const count = (kind: Item['kind']): number => documents.filter((document) => document.kind === kind).length;
  return (['sheet', 'pose'] as const).flatMap((kind) => (count(kind) === 0 ? [] : [countWords(count(kind), kindWord(kind))])).join(' and ') || 'An empty file';
};

const quotedList = (names: readonly string[]): string => names.map((name) => `'${name}'`).join(', ');

/** What a backup only carries, because nobody could read it. */
export const leftInFileWords = (names: readonly string[]): string =>
  `Studio could not read ${quotedList(names)} when this backup was made. The file has ${names.length === 1 ? 'it' : 'them'} as stored, so keep the file.`;

export const settingsPlanWords = (plan: SettingsPlan): string => {
  if (plan.way === 'refuse') return `The settings in this backup are left out, because ${whyRefusedWords(plan.refused)}.`;
  return `${plan.way === 'take' ? 'Your settings come with it' : 'This device keeps its own settings. The backup has others'}: ${settingsWords(plan.settings)}.`;
};

/** In place of the plan, when all sheets and asanas are here already. */
export const ONLY_SETTINGS = 'Only the settings are new here.';

/** After the sentence about the sheets and asanas, which are stored whatever becomes of the settings. */
export const settingsResultWords = (taken: Answer<boolean> | undefined): readonly string[] => {
  if (taken === undefined) return [];
  if ('fault' in taken) return ['Your settings could not be stored. Choose them again in Settings.'];
  return [taken.value ? 'Your settings are here too.' : 'This device keeps the settings that were chosen on it.'];
};

/** What a collection means and does not bring. Its row in the collection stays, and says that this version is not here. */
const otherVersionWords = ({ problems, documents }: Pick<SeveralDocuments, 'problems' | 'documents'>): string => {
  const names = problems.flatMap((problem) => (problem.code === 'document-changed'
    ? documents.filter(({ kind, id }) => kind === problem.kind && id === problem.id).map(({ name }) => name) : []));
  return names.length === 0 ? '' : ` The collection means another version of ${quotedList(names)} than the one in this file, and that is missing.`;
};

/** Where the first trouble is, for whoever repairs the file. What the format says about it helps no teacher. */
export const problemWords = ({ problems, backupFrom, documents }: Pick<SeveralDocuments, 'problems' | 'backupFrom' | 'documents'>): string => {
  const line = problems.find((problem) => problem.line !== undefined)?.line;
  const missing = backupFrom === undefined ? otherVersionWords({ problems, documents }) : '';
  return `Not everything in this file is as it should be, and only what is listed here can be kept.${missing}${line === undefined ? '' : ` Look at line ${line}.`} ${backupFrom === undefined ? ASK_AGAIN : 'Another backup may have the rest.'}`;
};
