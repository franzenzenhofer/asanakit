import type { JSX } from 'preact';
import { MessagePlace } from '../../ui/message.js';
import { MainButton } from '../../ui/round-button.js';
import { makeSheet } from './make-sheet.js';
import { useChanges } from './use-changes.js';

/** Begins a sheet and opens it. Where that fails, it says why above itself. */
export const NewSheet = (): JSX.Element => {
  const { message, dismiss, run } = useChanges();
  return (
    <div class="new-sheet">
      <MessagePlace message={message} onDismiss={dismiss} />
      <MainButton icon="plus" word="New sheet" onClick={() => run(makeSheet)} />
    </div>
  );
};
