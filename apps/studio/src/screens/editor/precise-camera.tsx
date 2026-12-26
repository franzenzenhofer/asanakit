import type { JSX } from 'preact';
import { cameraChoices, cameraChosen, cameraDials, cameraOf, cameraTurned, chosenCamera } from '../../engine/camera-dials.js';
import { Select } from '../../ui/select.js';
import { DialList } from './dial-list.js';
import type { PanelProps } from './panel.js';

const ABOUT = 'The asana is drawn like this wherever nobody chooses another view, on sheets too.';

/** From where the asana is seen when nothing else is said. */
export const PreciseCamera = ({ session, state: { document } }: PanelProps): JSX.Element => (
  <div class="precise-part">
    <Select
      label="Drawn from" hint={ABOUT} choices={cameraChoices(cameraOf(document))} chosen={chosenCamera(document)}
      onChoose={(chosen) => session.change((asana) => cameraChosen(asana, chosen))}
    />
    <DialList session={session} dials={cameraDials(document)} turn={cameraTurned} />
  </div>
);
