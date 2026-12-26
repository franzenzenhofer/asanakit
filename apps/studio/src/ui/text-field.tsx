import type { JSX } from 'preact';
import { Field, type FieldTexts } from './field.js';

export interface TextFieldProps extends FieldTexts {
  readonly value: string;
  readonly onInput: (value: string) => void;
  readonly disabled?: boolean;
  /** Somebody has left the field. */
  readonly onLeave?: () => void;
}

interface LineProps extends TextFieldProps {
  /** The language of the text, when it is not the one of the page. */
  readonly lang?: string;
}

/** Enter is the end of a line of text. On a phone the keyboard goes away with the focus. */
const leaveOnEnter = (event: JSX.TargetedKeyboardEvent<HTMLInputElement>): void => {
  if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
};

export const TextField = ({ value, onInput, onLeave, lang, disabled = false, ...texts }: LineProps): JSX.Element => (
  <Field {...texts}>
    {(ties) => (
      <input
        {...ties} class="control" type="text" lang={lang} value={value} disabled={disabled}
        onInput={(event) => onInput(event.currentTarget.value)} onBlur={() => onLeave?.()} onKeyDown={onLeave && leaveOnEnter}
      />
    )}
  </Field>
);
