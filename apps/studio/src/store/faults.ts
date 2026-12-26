import type { DocumentFault } from '../engine/documents.js';
import type { BaseFault, PinFault } from '../engine/identity.js';
import type { RefusedSetting } from '../engine/settings.js';
import type { ObjectRef, UnreadableObject } from './record.js';

/** What went wrong with the store, and with which object. Data only: a screen makes the sentence. */
export type StoreFault =
  /** The page was not opened over https, so the browser gives it no Web Crypto and no content can get its hash. */
  | { readonly code: 'insecure-page' }
  /** There is no room for a change. Nothing of it was stored, and what was there before is still there. */
  | { readonly code: 'storage-full' }
  /** The browser refused for another reason, given in its own words. */
  | { readonly code: 'storage-failed'; readonly reason: string }
  /** The library is needed to find the base of a variation, and it could not be loaded, such as without a connection. */
  | { readonly code: 'library-failed'; readonly reason: string }
  /** Nobody could say what the text that should be stored shows. `object` is what it was meant to replace. */
  | { readonly code: 'not-a-document'; readonly why: DocumentFault | BaseFault | PinFault; readonly object?: ObjectRef }
  /** A new object has the id of one that is here, `object`. */
  | { readonly code: 'taken'; readonly object: ObjectRef }
  /** Since it was read, somebody else, such as a second tab, stored another text under this id. */
  | { readonly code: 'changed-elsewhere'; readonly object: ObjectRef }
  /** Since it was read, somebody else removed it. */
  | { readonly code: 'gone'; readonly object: ObjectRef }
  /** It is no longer in Recently deleted: somebody else restored it, or its time was over. */
  | { readonly code: 'not-deleted' }
  /** An object keeps its kind and its id for ever, and the new text has another one. */
  | { readonly code: 'other-identity'; readonly object: ObjectRef; readonly received: ObjectRef }
  | { readonly code: 'unreadable'; readonly object: UnreadableObject }
  /** The settings of this device say something that this Studio does not know, and what was asked for needs them. */
  | { readonly code: 'settings-refused'; readonly refused: RefusedSetting };

/** Every failure of the store. The message is for a developer. */
export class StoreError extends Error {
  constructor(readonly fault: StoreFault, options?: ErrorOptions) {
    const about = 'object' in fault && fault.object !== undefined ? ` (${fault.object.kind} ${fault.object.id})` : '';
    super(`object store: ${fault.code}${about}`, options);
    this.name = 'StoreError';
  }
}
