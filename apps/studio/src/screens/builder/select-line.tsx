import type { JSX } from 'preact';
import { stepCount } from '../../engine/step-count.js';
import { Button } from '../../ui/button.js';
import { countWords } from '../words.js';
import type { Selection } from './use-selection.js';
import type { Sheet } from './workbench.js';

interface SelectLineProps {
  readonly sheet: Sheet;
  readonly selection: Selection;
}

/** Above the list: how many asanas it has, and the way to select several. It stays in view while somebody does. */
export const SelectLine = ({ sheet, selection: { picked, start, stop } }: SelectLineProps): JSX.Element | null => {
  const steps = stepCount(sheet);
  if (steps === 0) return null;
  return (
    <div class="list-line" data-selecting={picked !== undefined}>
      <p role="status">{picked === undefined ? countWords(steps, 'asana') : `${picked.length} selected`}</p>
      <Button kind="quiet" onClick={picked === undefined ? start : stop}>{picked === undefined ? 'Select' : 'Done'}</Button>
    </div>
  );
};
