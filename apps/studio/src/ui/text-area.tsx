import type { JSX } from 'preact';
import { Field } from './field.js';
import type { TextFieldProps } from './text-field.js';

interface TextAreaProps extends TextFieldProps {
  /** Somebody has left the field. */
  readonly onLeave?: () => void;
}

/** Several lines. It grows with its text: a hidden copy of the text in the same place gives it the height. */
export const TextArea = ({ value, onInput, onLeave, disabled = false, ...texts }: TextAreaProps): JSX.Element => (
  <Field {...texts}>
    {(ties) => (
      <div class="growing" data-text={value}>
        <textarea {...ties} class="control" value={value} disabled={disabled} onInput={(event) => onInput(event.currentTarget.value)} onBlur={() => onLeave?.()} />
      </div>
    )}
  </Field>
);
