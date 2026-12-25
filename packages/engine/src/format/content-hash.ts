import { canonicalCollection, canonicalPose, canonicalSheet } from './canonical.js';
import type { CollectionSpecInput } from './collection.js';
import type { ContentHash } from './hash.js';
import type { PoseSpecInput } from './schema.js';
import { isPin, isWhole, usedPoseIds, type PosePin, type SheetSpecInput } from './sheet.js';
import { FORMAT_VERSION } from './version.js';

/** The part of the web platform used here. Browsers, Workers and Node have it under the same names. */
declare const crypto: { readonly subtle: { digest(algorithm: 'SHA-256', data: Uint8Array): Promise<ArrayBuffer> } };
declare const TextEncoder: new () => { encode(text: string): Uint8Array };

const sha256 = async (text: string): Promise<ContentHash> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return `sha256:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
};

/** Which content such an entry has hangs on another document: a pin without a hash, or a variation without its base. */
const unresolved = (sheet: string, pose: string): Error =>
  new Error(`the sheet "${sheet}" does not say which exact "${pose}" it means, so it has no hash: put its poses in first, with resolveSheet`);

/** A pin for every pose the steps name. An entry that no step names is no content. */
const pinsOf = (sheet: SheetSpecInput): Promise<PosePin[]> => {
  const entries = new Map((sheet.poses ?? []).map((entry) => [entry.id, entry]));
  return Promise.all(usedPoseIds(sheet).map(async (id) => {
    const entry = entries.get(id);
    if (entry === undefined) throw new Error(`the sheet "${sheet.id}" has no pose "${id}" in its list, so it has no hash`);
    if (isPin(entry) && entry.hash !== undefined) return entry;
    if (!isWhole(entry)) throw unresolved(sheet.id, id);
    return { id, hash: await contentHash({ ...entry, asanakit: FORMAT_VERSION, kind: 'pose' }) };
  }));
};

/**
 * Which exact content a document has: the same on every machine, however the document is written down. A sheet has one
 * hash whether it carries its poses or pins them. A variation, alone or in a sheet, has the hash of its written-out form:
 * resolve it first, or this is an error. A page has Web Crypto only over https or on localhost.
 */
export const contentHash = async (document: PoseSpecInput | SheetSpecInput | CollectionSpecInput): Promise<ContentHash> => {
  switch (document.kind) {
    case 'pose': return sha256(canonicalPose(document));
    case 'sheet': return sha256(canonicalSheet(document, await pinsOf(document)));
    case 'collection': return sha256(canonicalCollection(document));
  }
};
