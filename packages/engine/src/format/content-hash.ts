import { canonicalPose, canonicalSheet, type HashableSheet, type PosePin } from './canonical.js';
import type { ContentHash } from './hash.js';
import type { PoseSpecInput } from './schema.js';
import { usedPoseIds } from './sheet.js';
import { FORMAT_VERSION } from './version.js';

/** The part of the web platform used here. Browsers, Workers and Node have it under the same names. */
declare const crypto: { readonly subtle: { digest(algorithm: 'SHA-256', data: Uint8Array): Promise<ArrayBuffer> } };
declare const TextEncoder: new () => { encode(text: string): Uint8Array };

const sha256 = async (text: string): Promise<ContentHash> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return `sha256:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
};

/** A pin for every pose the steps name. An entry that no step names is no content; of two with one id the last counts, as when it is drawn. */
const pinsOf = (sheet: HashableSheet): Promise<PosePin[]> => {
  const entries = new Map((sheet.poses ?? []).map((entry) => [entry.id, entry]));
  return Promise.all(usedPoseIds(sheet).map(async (id) => {
    const entry = entries.get(id);
    if (entry === undefined) throw new Error(`the sheet "${sheet.id}" does not carry the pose "${id}", so it has no hash`);
    if ('hash' in entry) return entry;
    return { id, hash: await contentHash({ ...entry, asanakit: FORMAT_VERSION, kind: 'pose' }) };
  }));
};

/**
 * Which exact content a document has: the same on every machine, however the document is written down. A sheet has one
 * hash whether it carries its poses or pins them. A variation has the hash of its written-out form: resolve it first, or
 * this is an error. A page has Web Crypto only over https or on localhost.
 */
export const contentHash = async (document: PoseSpecInput | HashableSheet): Promise<ContentHash> =>
  sha256(document.kind === 'pose' ? canonicalPose(document) : canonicalSheet(document, await pinsOf(document)));
