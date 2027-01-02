import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import type { Choice } from './choice.js';
import { chooseFirstOrLast } from './segmented.js';
import { useChosenInView } from './strip-row.js';

export interface Chip<Value extends string> extends Choice<Value> {
  /** It has the mark of what is the teacher's own. */
  readonly isOwn?: boolean;
}

interface ChipsProps<Value extends string> {
  /** Names the group for a screen reader. */
  readonly label: string;
  readonly chips: readonly Chip<Value>[];
  readonly chosen: Value;
  readonly onChoose: (value: Value) => void;
}

/** One of many: a row of words that scrolls by itself, always with the chosen one in view. */
export const Chips = <Value extends string>({ label, chips, chosen, onChoose }: ChipsProps<Value>): JSX.Element => {
  const name = useId();
  const row = useRef<HTMLDivElement>(null);
  useChosenInView(row, chosen);
  return (
    <div ref={row} class="chips" role="radiogroup" aria-label={label} onKeyDown={chooseFirstOrLast}>
      {chips.map((chip) => (
        <label key={chip.value} class="chip">
          <input class="visually-hidden" type="radio" name={name} checked={chip.value === chosen} onChange={() => onChoose(chip.value)} />
          {chip.isOwn === true && <span class="owner-dot" />}
          {chip.label}
        </label>
      ))}
    </div>
  );
};
