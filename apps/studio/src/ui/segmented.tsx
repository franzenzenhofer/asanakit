import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import type { Choice } from './choice.js';
import { StripRow } from './strip-row.js';
import { nextInStrip } from './strip.js';

interface SegmentedProps<Value extends string> {
  /** Names the group for a screen reader. */
  readonly label: string;
  readonly choices: readonly Choice<Value>[];
  /** Undefined when nothing is chosen yet. */
  readonly chosen: Value | undefined;
  readonly onChoose: (value: Value) => void;
}

/** Home and End. The arrow keys are the browser's own in a group of radio buttons. */
export const chooseFirstOrLast = (event: JSX.TargetedKeyboardEvent<HTMLDivElement>): void => {
  if (event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  const inputs = [...event.currentTarget.querySelectorAll<HTMLInputElement>('input:enabled')];
  const target = inputs[nextInStrip(event.key, 0, inputs.length) ?? 0];
  target?.focus();
  target?.click();
};

/** One of a few short values, all in view: 2D or 3D, the angles, A4 or Letter. */
export const Segmented = <Value extends string>({ label, choices, chosen, onChoose }: SegmentedProps<Value>): JSX.Element => {
  const name = useId();
  return (
    <StripRow role="radiogroup" label={label} chosen={chosen} onKeyDown={chooseFirstOrLast}>
      {choices.map((choice) => (
        <label key={choice.value} class="strip-item">
          <input
            class="visually-hidden"
            type="radio"
            name={name}
            checked={choice.value === chosen}
            disabled={choice.disabled}
            onChange={() => onChoose(choice.value)}
          />
          {choice.label}
        </label>
      ))}
    </StripRow>
  );
};
