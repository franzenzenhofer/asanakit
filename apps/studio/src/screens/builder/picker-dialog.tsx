import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { stepCount } from '../../engine/step-count.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { countWords } from '../words.js';
import { AsanaPicker } from './asana-picker.js';
import { TargetSelect } from './target-select.js';
import type { Adding } from './use-adding.js';
import type { OpenWork } from './workbench.js';

interface PickerDialogProps {
  readonly work: OpenWork;
  readonly adding: Adding;
  readonly onClose: () => void;
}

/** The picker on a phone. It stays open for as many asanas as somebody wants, and counts them. */
export const PickerDialog = ({ work: { bench, state }, adding, onClose }: PickerDialogProps): JSX.Element => {
  const steps = stepCount(state.document);
  const [before] = useState(steps);
  const added = Math.max(0, steps - before);
  return (
    <Dialog
      title="Add asanas"
      onClose={onClose}
      commands={(
        <>
          <p class="picker-count" role="status">{[...(adding.said === undefined ? [] : [adding.said]), `${countWords(added, 'asana')} added.`].join(' ')}</p>
          <div class="picker-commands">
            <Button atLimit={added === 0} onClick={() => bench.session.undo()}>Undo</Button>
            <Button kind="primary" onClick={onClose}>Done</Button>
          </div>
        </>
      )}
    >
      <TargetSelect sections={bench.look().sections} adding={adding} />
      <AsanaPicker purpose="add" place="tile" onPick={adding.add} />
    </Dialog>
  );
};
