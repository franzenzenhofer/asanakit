import type { JSX } from 'preact';
import type { Choice } from './choice.js';
import { Field, type FieldTexts } from './field.js';
import { Icon } from './icon.js';

interface SelectProps<Value extends string> extends FieldTexts {
  readonly choices: readonly Choice<Value>[];
  readonly chosen: Value;
  readonly onChoose: (value: Value) => void;
  readonly disabled?: boolean;
}

/** One of many values, in the list of the browser. For two to six short ones there is the segmented switch. */
export const Select = <Value extends string>(props: SelectProps<Value>): JSX.Element => {
  const { choices, chosen, onChoose, disabled = false, ...texts } = props;
  return (
    <Field {...texts}>
      {(ties) => (
        <span class="select">
          <select {...ties} class="control" value={chosen} disabled={disabled} onChange={(event) => onChoose(event.currentTarget.value as Value)}>
            {choices.map((choice) => (
              <option key={choice.value} value={choice.value} disabled={choice.disabled}>{choice.label}</option>
            ))}
          </select>
          <Icon name="open" />
        </span>
      )}
    </Field>
  );
};
