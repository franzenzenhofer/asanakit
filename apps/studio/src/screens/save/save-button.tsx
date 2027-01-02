import type { JSX } from 'preact';
import { isSaved } from '../../remix/save-list.js';
import { Button } from '../../ui/button.js';
import { Icon } from '../../ui/icon.js';
import type { Saving } from './use-saving.js';

/** While nobody knows yet whether the asana is saved, its place is empty: the filled button would flash for one that is. */
export const SaveButton = ({ offer, step, openList, saveNow }: Saving): JSX.Element => {
  const isThere = offer !== undefined && 'value' in offer && isSaved(offer.value.list) && step !== 'failed';
  return (
    <div class="save-button">
      {offer !== undefined && (
        <Button kind={isThere ? 'secondary' : 'primary'} busy={step === 'busy'} busyLabel="Saving..." onClick={isThere ? openList : saveNow}>
          {isThere && <Icon name="check" />}
          {isThere && 'Saved'}
          {isThere && <span class="visually-hidden">{' in your sheets, opens the list'}</span>}
          {!isThere && (step === 'failed' ? 'Try again' : 'Save')}
        </Button>
      )}
    </div>
  );
};
