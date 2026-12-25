import {
  applyVariation, contentHash, isVariation, type ContentHash, type PoseSpec, type VariationSpec,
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

/** Which exact content a document has. A variation has it only together with its base, so the text of that comes along. */
export type Identity =
  | { readonly hash: ContentHash; readonly base?: string }
  | { readonly fault: BaseFault };

type FoundBase = { readonly text: string; readonly pose: PoseSpec } | { readonly fault: BaseFault };

/**
 * Whether this text is the exact base. `undefined`: it is not that asana at all, or nobody can read it, and that is
 * told where it is listed.
 */
const judge = async ({ name, extends: { id: base } }: VariationSpec, hash: ContentHash, text: string): Promise<FoundBase | undefined> => {
  const reading = readDocument(text);
  if ('fault' in reading || reading.document.kind === 'sheet' || reading.document.id !== base) return undefined;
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

export const identify = async (document: KeptDocument, places: readonly FindText[]): Promise<Identity> => {
  if (document.kind === 'sheet' || !isVariation(document)) return { hash: await contentHash(document) };
  const base = await findBase(document, places);
  if ('fault' in base) return base;
  return { hash: await contentHash(applyVariation(base.pose, document)), base: base.text };
};
