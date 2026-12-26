import type { JSX } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import type { Answer } from '../../store/follow.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';

interface UnopenedProps {
  readonly kind: DocumentKind;
  readonly answer: Answer<unknown>;
  readonly onRetry: () => void;
}

/** Why there is nothing to work on. Nothing at all when the work is open. */
export const Unopened = ({ kind, answer, onRetry }: UnopenedProps): JSX.Element | null => {
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere kind={kind} /> : null;
};
