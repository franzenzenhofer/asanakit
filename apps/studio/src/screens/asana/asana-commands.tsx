import type { JSX } from 'preact';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { SaveButton } from '../save/save-button.js';
import type { Saving } from '../save/use-saving.js';
import { edit } from '../work/way.js';

interface AsanaCommandsProps {
  readonly id: string;
  readonly saving: Saving;
}

/** Every asana can be saved and changed. How the last Save ended stands with them, so it is in view with its Undo. */
export const AsanaCommands = ({ id, saving }: AsanaCommandsProps): JSX.Element => (
  <div class="asana-commands">
    <MessagePlace message={saving.message} onDismiss={saving.dismiss} />
    <SaveButton {...saving} />
    <Button onClick={() => edit({ kind: 'pose', id })}>Edit</Button>
  </div>
);
