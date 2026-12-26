import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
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
}

/** An own asana is changed in its place, and of any other one a teacher makes a copy. */
export const AsanaCommands = ({ id, asana: { origin, source } }: AsanaCommandsProps): JSX.Element => (
  <div class="asana-commands">
    {origin === 'made-here'
      ? <Button kind="primary" onClick={() => editAsana(id)}>Edit</Button>
      : <MakeOwn kind="pose" source={source} open={openVariation} />}
  </div>
);
