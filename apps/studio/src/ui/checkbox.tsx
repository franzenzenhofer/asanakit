import type { JSX } from 'preact';
import { Icon } from './icon.js';

interface CheckboxProps {
  readonly label: string;
  /** A second line, for what the label does not say. */
  readonly note?: string | undefined;
  /** `mixed` stands for a group of which only some are checked. A toggle checks them all. */
  readonly checked: boolean | 'mixed';
  readonly onToggle: () => void;
  readonly disabled?: boolean;
}

export const Checkbox = ({ label, note, checked, onToggle, disabled = false }: CheckboxProps): JSX.Element => (
  <label class="check-row">
    <span class="check">
      <input
        class="well"
        type="checkbox"
        checked={checked === true}
        indeterminate={checked === 'mixed'}
        disabled={disabled}
        onChange={onToggle}
      />
      <Icon name={checked === 'mixed' ? 'minus' : 'check'} />
    </span>
    {note === undefined ? label : <span class="radio-text">{label}<span class="radio-note">{note}</span></span>}
  </label>
);
