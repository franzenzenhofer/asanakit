import type { JSX } from 'preact';
import { isSaved } from '../../remix/save-list.js';
import { MainButton } from '../../ui/round-button.js';
import type { Saving } from './use-saving.js';

const nothing = (): void => undefined;

/** Save as the one red button of a page. While nobody knows yet whether the asana is saved, only its room is there: red would flash for one that is. */
export const SaveRound = ({ offer, step, openList, saveNow }: Saving): JSX.Element => {
  if (offer === undefined) return <span class="round-room" />;
  if (step === 'busy') return <MainButton icon="save" word="Saving" onClick={nothing} />;
  if (step === 'failed') return <MainButton icon="save" word="Try again" onClick={saveNow} />;
  return 'value' in offer && isSaved(offer.value.list)
    ? <MainButton isDone icon="saved" word="Saved" more=" in your sheets, opens the list" onClick={openList} />
    : <MainButton icon="save" word="Save" onClick={saveNow} />;
};
