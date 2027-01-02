/** In which steps of a sheet an asana is. It is worked out from the sheet each time and stored nowhere. */
import { isPin, type PoseEntryInput, type StepPlace } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument, type ContentHash, type KeptDocument } from './documents.js';
import { identify, textsIn, type FindText } from './identity.js';
import { libraryPose } from './library.js';
import { alone } from './newer.js';
import type { Source } from './work.js';

/** An asana in exactly one version. The name is part of the content. */
export interface ExactAsana {
  readonly id: string;
  readonly hash: ContentHash;
}

type Sheet = Extract<KeptDocument, { readonly kind: 'sheet' }>;

const sheetIn = ({ text }: Source): Sheet => {
  const document = checkedDocument(text);
  if (document.kind !== 'sheet') throw new Error(`"${document.id}" is no sheet`);
  return document;
};

const hashWith = async (document: KeptDocument, places: readonly FindText[]): Promise<ContentHash> => {
  const identity = await identify(document, places);
  if ('fault' in identity) throw new Error(`nobody knows what "${document.id}" shows: ${identity.fault.code}`);
  return identity.hash;
};

const placesOf = (texts: readonly string[]): readonly FindText[] => texts.map((text) => () => Promise.resolve(text));

/** The hash of a text that the store does not have yet, such as of a draft. */
export const hashOf = ({ text, base, bases = [] }: Source): Promise<ContentHash> =>
  hashWith(checkedDocument(text), placesOf([...(base === undefined ? [] : [base]), ...bases]));

const entryHash = (entry: PoseEntryInput, sheet: Sheet, { bases = [] }: Source): Promise<ContentHash> => {
  if (isPin(entry) && entry.hash !== undefined) return Promise.resolve(entry.hash);
  return hashWith(alone(entry) as KeptDocument, [textsIn(sheet), ...placesOf(bases)]);
};

/** A step that shows an asana, with what somebody has to know before it shows another one or goes. */
export interface ShowingStep {
  readonly place: StepPlace;
  /** As they are printed. A step on both sides has two. */
  readonly numbers: readonly number[];
  /** What is printed there. */
  readonly name: string;
  readonly hasNote: boolean;
}

export interface Showing {
  readonly id: string;
  /** `exact`: in this very version. `other`: in an earlier or a later one. */
  readonly version: 'exact' | 'other';
  /** In the order of the sheet, at least one. */
  readonly steps: readonly ShowingStep[];
}

const nameOf = (entry: PoseEntryInput): string => (isPin(entry) ? libraryPose(entry.id)?.pose.name : entry.name) ?? entry.id;

/** The steps of a sheet with this asana in any version. All of them show the same one, because a sheet has an id once. */
export const showingOf = async (source: Source, { id, hash }: ExactAsana): Promise<Showing | undefined> => {
  const sheet = sheetIn(source);
  const entry = sheet.poses.find((one) => one.id === id);
  if (entry === undefined) return undefined;
  let printed = 0;
  const steps = sheet.sections.flatMap((section, index) => section.steps.flatMap(({ pose, side, label, note }, step): readonly ShowingStep[] => {
    const numbers = side === 'both' ? [printed + 1, printed + 2] : [printed + 1];
    printed += numbers.length;
    return pose === id ? [{ place: { section: index, step }, numbers, name: label ?? nameOf(entry), hasNote: note !== undefined && note !== '' }] : [];
  }));
  if (steps.length === 0) return undefined;
  return { id, version: await entryHash(entry, sheet, source) === hash ? 'exact' : 'other', steps };
};

/** Those of the sheets that show exactly this asana. With one of them it is saved. */
export const sheetsShowing = async <Sheet extends Source>(sheets: readonly Sheet[], asana: ExactAsana): Promise<readonly Sheet[]> => {
  const found = await Promise.all(sheets.map((sheet) => showingOf(sheet, asana)));
  return sheets.filter((_, index) => found[index]?.version === 'exact');
};
