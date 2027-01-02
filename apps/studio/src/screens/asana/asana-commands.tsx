import type { JSX } from 'preact';
import { useCallback } from 'preact/hooks';
import type { ObjectStore } from '../../store/objects.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { SaveButton } from '../save/save-button.js';
import type { Saving } from '../save/use-saving.js';
import { useStored } from '../use-stored.js';
import { CONTINUE } from '../words.js';
import { edit } from '../work/way.js';

interface AsanaCommandsProps {
  readonly id: string;
  readonly saving: Saving;
}

/** Whether it was changed on this device and the change is not saved yet. */
const useHasDraft = (id: string): boolean => {
  const { answer } = useStored(useCallback((store: ObjectStore) => store.draft(id), [id]));
  return answer !== undefined && 'value' in answer && answer.value !== undefined;
};

/** Every asana can be saved and changed. How the last Save ended stands with them, so it is in view with its Undo. */
export const AsanaCommands = ({ id, saving }: AsanaCommandsProps): JSX.Element => (
  <div class="asana-commands">
    <MessagePlace message={saving.message} onDismiss={saving.dismiss} />
    <SaveButton {...saving} />
    <Button onClick={() => edit({ kind: 'pose', id })}>{useHasDraft(id) ? CONTINUE : 'Edit'}</Button>
  </div>
);
