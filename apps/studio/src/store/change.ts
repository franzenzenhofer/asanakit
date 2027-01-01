import { readDocument, type ContentHash, type KeptDocument } from '../engine/documents.js';
import { identify, type FindText } from '../engine/identity.js';
import type { DraftChange } from './draft-record.js';
import { StoreError, type StoreFault } from './faults.js';
import { refOf, type Origin, type StoredObject, type UnreadableObject } from './record.js';

/** A document on its way into the store. */
export interface Draft {
  readonly text: string;
  readonly origin: Origin;
  /** Hashes it had on another device, when it comes from a backup. */
  readonly earlierHashes?: readonly ContentHash[];
  /** For a variation: the text of its base, when the caller has it, such as from the variation that is copied. */
  readonly base?: string;
  /** The same for a sheet with variations in it. */
  readonly bases?: readonly string[];
}

/**
 * `was` is the object as the caller read it. If the store holds another text by now, the change is refused.
 *
 * A replacement keeps the state before as an earlier version. An amendment does not: it is for a state that nobody has
 * left yet, such as the one of half a second ago while somebody goes on working.
 */
export type Change = Writing | Removal | Declining | Reversal;

/** Everything that one step of the store can do. A Save puts an asana into sheets and ends its draft at the same time. */
export type StoreChange = Change | DraftChange;

type Writing =
  | ({ readonly do: 'add' } & Draft)
  | ({ readonly do: 'replace' | 'amend'; readonly was: StoredObject } & Draft);

interface Removal {
  /** What is removed waits in Recently deleted. What is erased is gone, for the case that there is no room to keep it. */
  readonly do: 'remove' | 'erase';
  readonly was: StoredObject | UnreadableObject;
}

/** What the teacher says no to is no change of the object: it keeps its text, its hash and its day. */
interface Declining {
  readonly do: 'decline';
  readonly was: StoredObject;
  /** All answers that count from now on. */
  readonly declined: readonly string[];
}

/**
 * Undo of one replacement: the object and its versions are what they were before it. It is refused when anything was stored
 * after that step, because then it is not the last one any more.
 */
export interface Reversal {
  readonly do: 'take-back';
  /** What the replacement has stored. */
  readonly was: StoredObject;
  /** What it was made to. */
  readonly before: StoredObject;
}

type Content = Omit<StoredObject, 'createdAt' | 'changedAt' | 'declined'>;

interface Write {
  readonly do: 'write';
  readonly was: StoredObject | undefined;
  /** Whether `was` becomes an earlier version. */
  readonly keepsVersion: boolean;
  readonly content: Content;
}

/** A change with everything worked out that takes time, so that the transaction waits for nothing but the store. */
export type Step = Removal | Write | Declining | Reversal | DraftChange;

export const refuse = (fault: StoreFault): never => {
  throw new StoreError(fault);
};

/** A change whose text is a document of the right kind and id. */
interface Checked {
  readonly change: Writing;
  readonly was: StoredObject | undefined;
  readonly document: KeptDocument;
}

const refuseText = (why: Extract<StoreFault, { readonly code: 'not-a-document' }>['why'], was: StoredObject | undefined): never =>
  refuse({ code: 'not-a-document', why, ...(was === undefined ? {} : { object: refOf(was) }) });

const check = (change: Writing): Checked => {
  const was = change.do === 'add' ? undefined : change.was;
  const reading = readDocument(change.text);
  if ('fault' in reading) return refuseText(reading.fault, was);
  const { kind, id, name } = reading.document;
  if (was !== undefined && (was.kind !== kind || was.id !== id)) {
    return refuse({ code: 'other-identity', object: refOf(was), received: { kind, id, name } });
  }
  return { change, was, document: reading.document };
};

const stepOf = async ({ change, was, document }: Checked, places: readonly FindText[]): Promise<Step> => {
  const { text, origin, earlierHashes = [] } = change;
  // The bases that the variations already have come first: an edit must not fail because the original changed meanwhile.
  const atHand = [change.base, was?.base, ...(change.bases ?? []), ...(was?.bases ?? [])].map((base): FindText => () => Promise.resolve(base));
  const identity = await identify(document, [...atHand, ...places]);
  if ('fault' in identity) return refuseText(identity.fault, was);
  const { kind, id, name } = document;
  return { do: 'write', was, keepsVersion: change.do === 'replace', content: { kind, id, name, text, origin, earlierHashes, ...identity } };
};

/** Works the changes out. The base of a variation may come with the same changes, before or after it, or from one of the places. */
export const prepare = async (changes: readonly StoreChange[], places: readonly FindText[]): Promise<Step[]> => {
  const checked = changes.map((change) => ('text' in change ? check(change) : change));
  const texts = new Map(checked.flatMap((item) => ('document' in item && item.document.kind === 'pose' ? [[item.document.id, item.change.text]] : [])));
  const together: FindText = (id) => Promise.resolve(texts.get(id));
  return Promise.all(checked.map(async (item) => ('document' in item ? stepOf(item, [together, ...places]) : item)));
};

/** The record that takes the place of `before`, or the first one of a new object. Only a version leaves its hash behind. */
export const recordAfter = ({ content, keepsVersion }: Write, before: StoredObject | undefined, now: string): StoredObject => {
  const hashes = [...content.earlierHashes, ...(before === undefined ? [] : [...before.earlierHashes, ...(keepsVersion ? [before.hash] : [])])];
  const declined = before?.declined === undefined ? {} : { declined: before.declined };
  return { ...content, ...declined, earlierHashes: [...new Set(hashes)], createdAt: before?.createdAt ?? now, changedAt: now };
};
