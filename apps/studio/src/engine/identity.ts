import {
  applyVariation, carriedPoses, contentHash, isPin, isVariation, serializePose,
  type ContentHash, type PoseEntryInput, type PoseSpec, type PoseSpecInput, type SheetSpecInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { readDocument, type KeptDocument } from './documents.js';

/** One place to look for an asana by its id: its text, or `undefined`. */
export type FindText = (id: string) => Promise<string | undefined>;

/** Why nobody can say what a variation shows. `name` is its own name, `base` the id of the asana it was made from. */
export type BaseFault =
  /** It does not say by hash which exact base it means. */
  | { readonly code: 'base-not-pinned'; readonly name: string; readonly base: string }
  | { readonly code: 'base-missing'; readonly name: string; readonly base: string }
  /** The base that is here is another version, `found`, than the one it was made from, `hash`. */
  | { readonly code: 'base-changed'; readonly name: string; readonly base: string; readonly hash: ContentHash; readonly found: ContentHash }
  /** What is here under the id of the base is itself a variation, of `itsBase`. */
  | { readonly code: 'base-is-variation'; readonly name: string; readonly base: string; readonly itsBase: string };

/** The sheet `name` names the asana `pose` and says neither what it looks like nor, by hash, which exact one it means. */
export interface PinFault {
  readonly code: 'pose-not-pinned';
  readonly name: string;
  readonly pose: string;
}

/**
 * Which exact content a document has. A variation has it only together with its base, so the text of that comes along, and
 * a sheet brings the bases of all variations in it.
 */
export type Identity =
  | { readonly hash: ContentHash; readonly base?: string; readonly bases?: readonly string[] }
  | { readonly fault: BaseFault | PinFault };

type FoundBase = { readonly text: string; readonly pose: PoseSpec } | { readonly fault: BaseFault };

/**
 * Whether this text is the exact base. `undefined`: it is not that asana at all, or nobody can read it, and that is
 * told where it is listed.
 */
const judge = async ({ name, extends: { id: base } }: VariationSpec, hash: ContentHash, text: string): Promise<FoundBase | undefined> => {
  const reading = readDocument(text);
  if ('fault' in reading || reading.document.kind !== 'pose' || reading.document.id !== base) return undefined;
  const pose = reading.document;
  if (isVariation(pose)) return { fault: { code: 'base-is-variation', name, base, itsBase: pose.extends.id } };
  const found = await contentHash(pose);
  return found === hash ? { text, pose } : { fault: { code: 'base-changed', name, base, hash, found } };
};

/** Asks one place after the other and stops at the exact base. The hash decides, so the order only saves time. */
const findBase = async (variation: VariationSpec, places: readonly FindText[]): Promise<FoundBase> => {
  const { name, extends: { id: base, hash } } = variation;
  if (hash === undefined) return { fault: { code: 'base-not-pinned', name, base } };
  let other: FoundBase | undefined;
  for (const find of places) {
    const text = await find(base);
    const judged = text === undefined ? undefined : await judge(variation, hash, text);
    if (judged !== undefined && 'pose' in judged) return judged;
    other = judged ?? other;
  }
  return other ?? { fault: { code: 'base-missing', name, base } };
};

/** A variation put together with its exact base. */
type WholeVariation = { readonly pose: PoseSpecInput; readonly base: string } | { readonly fault: BaseFault };

const wholeVariation = async (variation: VariationSpec, places: readonly FindText[]): Promise<WholeVariation> => {
  const base = await findBase(variation, places);
  return 'fault' in base ? base : { pose: applyVariation(base.pose, variation), base: base.text };
};

type JudgedEntry = { readonly entry: PoseEntryInput; readonly base?: string } | { readonly fault: BaseFault | PinFault };

/** A pin with a hash stays a pin: it means a drawing of the library that may be an older one than the library has now. */
const judgeEntry = async (entry: PoseEntryInput, sheet: SheetSpecInput, places: readonly FindText[]): Promise<JudgedEntry> => {
  if (isPin(entry)) return entry.hash === undefined ? { fault: { code: 'pose-not-pinned', name: sheet.name, pose: entry.id } } : { entry };
  if (!isVariation(entry)) return { entry };
  const whole = await wholeVariation({ ...entry, asanakit: sheet.asanakit, kind: 'pose' }, places);
  return 'fault' in whole ? whole : { entry: whole.pose, base: whole.base };
};

/** A sheet whose variations are written out whole, and the texts of their bases, every one once. Pins stay pins. */
export type WholeVariations =
  | { readonly sheet: SheetSpecInput; readonly bases: readonly string[] }
  | { readonly fault: BaseFault | PinFault };

/** The asanas that a sheet carries whole, as a place to look for one. */
export const textsIn = (sheet: SheetSpecInput): FindText => {
  const carried = carriedPoses(sheet);
  return (id) => {
    const pose = carried(id);
    return Promise.resolve(pose === undefined ? undefined : serializePose(pose));
  };
};

/** Every entry counts, also one that no step names at the moment: a step may come back, and its base could be gone by then. */
export const withWholeVariations = async (sheet: SheetSpecInput, places: readonly FindText[]): Promise<WholeVariations> => {
  const inSheet = textsIn(sheet);
  const poses: PoseEntryInput[] = [];
  const bases = new Set<string>();
  for (const judged of await Promise.all((sheet.poses ?? []).map((entry) => judgeEntry(entry, sheet, [inSheet, ...places])))) {
    if ('fault' in judged) return judged;
    poses.push(judged.entry);
    if (judged.base !== undefined) bases.add(judged.base);
  }
  return { sheet: { ...sheet, poses }, bases: [...bases] };
};

const identifySheet = async (document: SheetSpecInput, places: readonly FindText[]): Promise<Identity> => {
  const whole = await withWholeVariations(document, places);
  if ('fault' in whole) return whole;
  const { sheet, bases } = whole;
  return { hash: await contentHash(sheet), ...(bases.length === 0 ? {} : { bases }) };
};

export const identify = async (document: KeptDocument, places: readonly FindText[]): Promise<Identity> => {
  if (document.kind === 'sheet') return identifySheet(document, places);
  if (document.kind === 'collection' || !isVariation(document)) return { hash: await contentHash(document) };
  const whole = await wholeVariation(document, places);
  return 'fault' in whole ? whole : { hash: await contentHash(whole.pose), base: whole.base };
};
