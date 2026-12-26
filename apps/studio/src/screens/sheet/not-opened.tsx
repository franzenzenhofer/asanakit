import type { JSX } from 'preact';
import { formatRoute } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { MessagePlace } from '../../ui/message.js';
import { faultWords, unreadableWords } from '../words.js';

/** For an address that no sheet has. */
export const NotHere = (): JSX.Element => (
  <>
    <p>This sheet is not on this device.</p>
    <p><a class="page-link" href={formatRoute({ page: 'library' })}>Open the Library</a></p>
    <p><a class="page-link" href={formatRoute({ page: 'deleted' })}>Look in Recently deleted</a></p>
  </>
);

export const NotOpened = ({ fault, onRetry }: { readonly fault: StoreFault; readonly onRetry: () => void }): JSX.Element => {
  if (fault.code !== 'unreadable') return <MessagePlace message={{ text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: onRetry }] }} />;
  return (
    <>
      <MessagePlace message={{ text: unreadableWords(fault.object), tone: 'error', actions: [] }} />
      <p><a class="page-link" href={formatRoute({ page: 'my-work' })}>Open My work</a></p>
    </>
  );
};
