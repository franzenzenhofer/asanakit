import type { JSX } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import type { SessionState } from '../../store/session.js';

type Touched = Pick<SessionState<DocumentKind>, 'stored' | 'canUndo'>;

/** Whether what is shown is a copy that says the same as its original, and that nobody has stored. */
export const isUntouched = ({ stored, canUndo }: Touched): boolean => stored === undefined && !canUndo;

/** The id that what is shown has or gets in the store. Undefined for a copy that nobody has changed. */
export const changedId = (state: Touched & { readonly document: { readonly id: string } } | undefined): string | undefined =>
  (state === undefined || isUntouched(state) ? undefined : state.document.id);

/** What the first change will do. It stands where the source of the copy stands from then on, so nothing moves under the finger that makes it. */
export const FirstChange = (): JSX.Element => <p class="first-change">Your first change makes your own copy. The original stays.</p>;
