/** What the receive screen and Import say. Every sentence about a trouble ends with the one thing that helps. */
import type { ReceiveFault } from '../../engine/received.js';
import type { Known } from '../../remix/known.js';
import type { LinkFault } from '../../share/codec.js';
import type { FileFault } from '../../share/given.js';
import { notLoadedWords } from '../words.js';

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
  'file-too-large': () => 'This is larger than any sheet or asana, so it was not opened. Choose another file.',
  'file-unreadable': () => 'The browser could not read this file. Choose it again.',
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

const KNOWN: Readonly<Record<Known['as'], (thing: string, place: string) => string>> = {
  same: (thing, place) => `This ${thing} is in ${place}.`,
  older: (thing, place) => `You have a newer version of this ${thing} in ${place}.`,
  other: (thing, place) => `There is another version of this ${thing} in ${place}. It stays as it is. To have this one too, make it your own.`,
};

/** What is on this device already. `thing` is "sheet" or "asana". */
export const knownWords = ({ place, as }: Known, thing: string): string => KNOWN[as](thing, place === 'library' ? 'the Library' : 'My work');
