import type { JSX, RefObject } from 'preact';
import { Field } from './field.js';
import type { TextFieldProps } from './text-field.js';

/** How many lines are in view. The rest scrolls, so what is said about the text stays beside it. */
const LINES = 10;

interface SourceAreaProps extends TextFieldProps {
  readonly area: RefObject<HTMLTextAreaElement>;
}

/** Marks this line of the text, counted from 1, and brings it into view. */
export const showLine = (area: HTMLTextAreaElement, line: number): void => {
  const lines = area.value.split('\n');
  const start = lines.slice(0, line - 1).reduce((length, one) => length + one.length + 1, 0);
  area.focus();
  area.setSelectionRange(start, start + (lines[line - 1] ?? '').length);
  // No line is broken in two, so all of them have the same height.
  area.scrollTop = (area.scrollHeight * (line - 1)) / lines.length - area.clientHeight / 2;
  area.scrollLeft = 0;
};

/** A text for a machine, in which every line and every space counts. Nothing on the way may correct it. */
export const SourceArea = ({ value, onInput, onLeave, area, disabled = false, ...texts }: SourceAreaProps): JSX.Element => (
  <Field {...texts}>
    {(ties) => (
      <textarea
        {...ties} ref={area} class="control source" rows={LINES} wrap="off" value={value} disabled={disabled}
        spellcheck={false} autocapitalize="off" autocomplete="off" autocorrect="off"
        onInput={(event) => onInput(event.currentTarget.value)} onBlur={() => onLeave?.()}
      />
    )}
  </Field>
);
