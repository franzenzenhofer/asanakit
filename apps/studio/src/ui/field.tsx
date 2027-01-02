import type { JSX } from 'preact';
import { useId } from 'preact/hooks';

export interface FieldTexts {
  readonly label: string;
  readonly hint?: string;
  /** Why the value cannot stay, and what to do. The value itself is kept. */
  readonly error?: string;
}

/** What ties a control to its texts. */
interface ControlTies {
  readonly id: string;
  readonly 'aria-describedby': string;
  readonly 'aria-invalid': boolean;
}

interface FieldProps extends FieldTexts {
  /** The place of the field says what it is for. A screen reader says the label. */
  readonly isLabelHidden?: boolean;
  readonly children: (ties: ControlTies) => JSX.Element;
}

/** The label above a control, its hint and its error below. */
export const Field = ({ label, hint, error, isLabelHidden = false, children }: FieldProps): JSX.Element => {
  const id = useId();
  return (
    <div class="field">
      <label for={id} {...(isLabelHidden ? { class: 'visually-hidden' } : {})}>{label}</label>
      {children({ id, 'aria-describedby': `${id}-hint ${id}-error`, 'aria-invalid': error !== undefined })}
      <p class="field-hint" id={`${id}-hint`}>{hint}</p>
      {/* Always there: a screen reader announces only what appears inside a region it already knows. */}
      <p class="field-error" id={`${id}-error`} aria-live="polite">{error}</p>
    </div>
  );
};
