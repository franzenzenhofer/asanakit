import type { ComponentChildren, JSX } from 'preact';
import { useId } from 'preact/hooks';
import type { Choice } from './choice.js';

interface RadioChoice<Value extends string> extends Choice<Value> {
  /** A second line below the label. */
  readonly note?: string;
  /** A picture at the end of the row. */
  readonly sample?: ComponentChildren;
}

interface RadioListProps<Value extends string> {
  readonly label: string;
  readonly choices: readonly RadioChoice<Value>[];
  readonly chosen: Value;
  readonly onChoose: (value: Value) => void;
}

/** One of several values that need a row each: a sentence, or a picture to choose by. */
export const RadioList = <Value extends string>({ label, choices, chosen, onChoose }: RadioListProps<Value>): JSX.Element => {
  const name = useId();
  return (
    <fieldset class="radio-list">
      <legend>{label}</legend>
      {choices.map(({ value, label: text, note, sample, disabled }) => (
        <label key={value} class="radio-row">
          <input class="well" type="radio" name={name} checked={value === chosen} disabled={disabled} onChange={() => onChoose(value)} />
          <span class="radio-text">
            {text}
            {note !== undefined && <span class="radio-note">{note}</span>}
          </span>
          {sample}
        </label>
      ))}
    </fieldset>
  );
};
