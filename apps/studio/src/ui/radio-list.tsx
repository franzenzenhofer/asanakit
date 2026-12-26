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
  /** A line below it: what the choice is for. */
  readonly about?: string;
  readonly choices: readonly RadioChoice<Value>[];
  /** Undefined when nothing is chosen yet. */
  readonly chosen: Value | undefined;
  readonly onChoose: (value: Value) => void;
}

/** One of several values that need a row each: a sentence, or a picture to choose by. */
export const RadioList = <Value extends string>({ label, about, choices, chosen, onChoose }: RadioListProps<Value>): JSX.Element => {
  const name = useId();
  return (
    <fieldset class="radio-list">
      <legend>{label}</legend>
      {about !== undefined && <p class="radio-about">{about}</p>}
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
