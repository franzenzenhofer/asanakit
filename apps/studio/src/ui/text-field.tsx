import type { JSX } from 'preact';
import { Field, type FieldTexts } from './field.js';

export interface TextFieldProps extends FieldTexts {
  readonly value: string;
  readonly onInput: (value: string) => void;
  readonly disabled?: boolean;
}

export const TextField = ({ value, onInput, disabled = false, ...texts }: TextFieldProps): JSX.Element => (
  <Field {...texts}>
    {(ties) => (
      <input {...ties} class="control" type="text" value={value} disabled={disabled} onInput={(event) => onInput(event.currentTarget.value)} />
    )}
  </Field>
);
