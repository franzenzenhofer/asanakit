import type { JSX } from 'preact';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import { suggestSwaps, type Swapped } from '../../engine/swap-list.js';
import { Dialog } from '../../ui/dialog.js';
import { AsanaPicker } from './asana-picker.js';

export interface Swapping extends Swapped {
  /** What the step is called now. */
  readonly name: string;
  readonly onPick: (asana: PickableAsana) => void;
  readonly onClose: () => void;
}

/** Another asana for a step: its variations, its family, and everything else by a search. */
export const SwapDialog = ({ name, onPick, onClose, ...swapped }: Swapping): JSX.Element => (
  <Dialog title={`Swap ${name}`} onClose={onClose}>
    <AsanaPicker
      purpose="swap"
      place="tile"
      onPick={onPick}
      suggest={(shelves) => {
        const { variations, family } = suggestSwaps(swapped, shelves);
        return [{ title: 'Variations', asanas: variations }, { title: 'Same family', asanas: family }];
      }}
    />
  </Dialog>
);
