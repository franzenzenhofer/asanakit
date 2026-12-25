import type { JSX } from 'preact';
import { Icon } from './icon.js';

interface CheckboxProps {
  readonly label: string;
  /** `mixed` stands for a group of which only some are checked. A toggle checks them all. */
  readonly checked: boolean | 'mixed';
  readonly onToggle: () => void;
  readonly disabled?: boolean;
}

export const Checkbox = ({ label, checked, onToggle, disabled = false }: CheckboxProps): JSX.Element => (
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
    {label}
  </label>
);
