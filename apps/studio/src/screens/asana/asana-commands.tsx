import type { JSX } from 'preact';
import { movedCamera, type Look } from '../../engine/angles.js';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { useAddToSheet } from '../add-to-sheet/use-add-to-sheet.js';
import { editAsana } from '../editor/way.js';
import { MakeOwn } from '../sheet/sheet-head.js';
import { justMade } from '../sheet/use-make-own.js';
import type { OpenAsana } from './open-asana.js';

/** Opens the variation that was just made, in the editor. */
export const openVariation = (id: string): void => {
  justMade.value = id;
  goTo({ page: 'asana-editor', id });
};

interface AsanaCommandsProps {
  readonly id: string;
  readonly asana: OpenAsana;
  /** From where it is seen, which goes along into a sheet. */
  readonly look: Look;
}

/** An own asana is changed in its place, and of any other one a teacher makes a copy. Each can go into a sheet. */
export const AsanaCommands = ({ id, asana: { origin, source, view, pick }, look }: AsanaCommandsProps): JSX.Element => {
  const { ask, part } = useAddToSheet();
  const addToSheet = (): void => {
    const camera = movedCamera(view.pose.camera, look);
    ask({ asana: pick, ...(camera === undefined ? {} : { camera }) });
  };
  return (
    <div class="asana-commands">
      {origin === 'made-here'
        ? <Button kind="primary" onClick={() => editAsana(id)}>Edit</Button>
        : <MakeOwn kind="pose" source={source} open={openVariation} />}
      <Button onClick={addToSheet}>Add to sheet</Button>
      {part}
    </div>
  );
};
