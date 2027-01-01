import type { JSX } from 'preact';
import { movedCamera, type Look } from '../../engine/angles.js';
import { Button } from '../../ui/button.js';
import { useAddToSheet } from '../add-to-sheet/use-add-to-sheet.js';
import { EditButton } from '../work/edit-button.js';
import type { OpenAsana } from './open-asana.js';

interface AsanaCommandsProps {
  readonly id: string;
  readonly asana: OpenAsana;
  /** From where it is seen, which goes along into a sheet. */
  readonly look: Look;
}

/** Every asana can be changed, and go into a sheet. */
export const AsanaCommands = ({ id, asana: { view, pick }, look }: AsanaCommandsProps): JSX.Element => {
  const { ask, part } = useAddToSheet();
  const addToSheet = (): void => {
    const camera = movedCamera(view.pose.camera, look);
    ask({ asana: pick, ...(camera === undefined ? {} : { camera }) });
  };
  return (
    <div class="asana-commands">
      <EditButton kind="pose" id={id} />
      <Button onClick={addToSheet}>Add to sheet</Button>
      {part}
    </div>
  );
};
