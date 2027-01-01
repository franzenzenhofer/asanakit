/** What happens to something that came from outside when a teacher may have it already. One table, for a link, a file and a backup. */
import { checkedDocument, type ContentHash, type DocumentKind } from '../engine/documents.js';
import { readWork, sourceOf, type Source } from '../engine/work.js';
import type { Change } from '../store/change.js';
import type { Origin, StoredObject, UnreadableObject } from '../store/record.js';
import { receivedCopy } from './copy.js';
import { isGeneral } from './general.js';

export interface Incoming {
  readonly kind: DocumentKind;
  readonly source: Source;
  readonly hash: ContentHash;
  /** The hashes it had before. Only a backup knows them. */
  readonly earlierHashes: readonly ContentHash[];
  readonly from: 'somebody' | 'backup';
  /** What it counts as here. Somebody else's stays as it came, and its first change makes a copy. A backup says what it was before. */
  readonly origin: Origin;
}

/** What this device has under the same id. */
export interface Here {
  readonly own: StoredObject | UnreadableObject | undefined;
  readonly library: ContentHash | undefined;
}

/** `newer`: mine was received and never changed. `both-changed`: nobody can say which of the two is the right one. */
export type Question = 'newer' | 'both-changed';

export type Decision =
  | { readonly way: 'add' }
  /** The Library has another one with this id, and that must stay in reach. */
  | { readonly way: 'add-beside' }
  | { readonly way: 'replace'; readonly was: StoredObject }
  /** `same`: the same content is here. `older`: mine was like this before. */
  | { readonly way: 'skip'; readonly why: 'same' | 'older'; readonly place: 'my-work' | 'library' }
  | { readonly way: 'skip'; readonly why: 'unreadable'; readonly object: UnreadableObject }
  | { readonly way: 'ask'; readonly question: Question; readonly was: StoredObject };

/** An asana, a sheet or a collection that came, and what this device does with it. */
export interface Item {
  readonly kind: DocumentKind;
  readonly id: string;
  readonly name: string;
  readonly incoming: Incoming;
  readonly decision: Decision;
}

/** `replace` is "Take theirs" too. Whatever is chosen, the one that goes stays as an earlier version. */
export type Choice = 'replace' | 'keep-both' | 'keep-mine';

/** The first one holds until somebody chooses. */
export const CHOICES = {
  newer: ['replace', 'keep-both'],
  'both-changed': ['keep-both', 'keep-mine', 'replace'],
} as const satisfies Readonly<Record<Question, readonly Choice[]>>;

const besideOwn = ({ hash, earlierHashes, from }: Incoming, own: StoredObject): Decision => {
  if (own.hash === hash) return { way: 'skip', why: 'same', place: 'my-work' };
  if (own.earlierHashes.includes(hash)) return { way: 'skip', why: 'older', place: 'my-work' };
  if (earlierHashes.includes(own.hash)) return { way: 'replace', was: own };
  // Of what a backup does not know, nobody can say that the backup is newer.
  return { way: 'ask', question: own.origin === 'received' && from === 'somebody' ? 'newer' : 'both-changed', was: own };
};

/** The General of somebody else never becomes, or changes, the one of this teacher. */
const isTheirGeneral = ({ kind, source, from }: Incoming): boolean => from === 'somebody' && isGeneral({ kind, id: checkedDocument(source.text).id });

/** The teacher's own one counts before the one of the Library, as when it is opened. */
export const decide = (incoming: Incoming, { own, library }: Here): Decision => {
  if (isTheirGeneral(incoming)) return own !== undefined && 'hash' in own && own.hash === incoming.hash ? { way: 'skip', why: 'same', place: 'my-work' } : { way: 'add-beside' };
  if (own !== undefined) return 'why' in own ? { way: 'skip', why: 'unreadable', object: own } : besideOwn(incoming, own);
  if (library === undefined) return { way: 'add' };
  return library === incoming.hash ? { way: 'skip', why: 'same', place: 'library' } : { way: 'add-beside' };
};

/** What counts for a question: the choice, if it is one of its answers. A question can change while somebody thinks about it. */
export const chosenFor = (question: Question, choice: Choice | undefined): Choice => {
  const choices: readonly Choice[] = CHOICES[question];
  return choices.find((one) => one === choice) ?? CHOICES[question][0];
};

/** What becomes of an object: `beside` is stored under an id of its own, and of `left` nothing is stored. */
export type Outcome = 'added' | 'replaced' | 'beside' | 'left';

const OF_CHOICE = { replace: 'replaced', 'keep-both': 'beside', 'keep-mine': 'left' } as const satisfies Record<Choice, Outcome>;
const OF_WAY = { add: 'added', 'add-beside': 'beside', replace: 'replaced', skip: 'left' } as const;

export const outcomeOf = (decision: Decision, choice?: Choice): Outcome =>
  (decision.way === 'ask' ? OF_CHOICE[chosenFor(decision.question, choice)] : OF_WAY[decision.way]);

/** The change of the store that this comes to. Nothing for what is left out. */
export const changeFor = async (incoming: Incoming, decision: Decision, choice?: Choice): Promise<Change | undefined> => {
  const { kind, source, earlierHashes, origin } = incoming;
  const outcome = outcomeOf(decision, choice);
  if (outcome === 'left') return undefined;
  if (outcome === 'beside') return { do: 'add', origin, ...sourceOf(await receivedCopy(await readWork(kind, source))) };
  if (!('was' in decision)) return { do: 'add', origin, earlierHashes, ...source };
  return { do: 'replace', was: decision.was, origin, earlierHashes, ...source };
};
