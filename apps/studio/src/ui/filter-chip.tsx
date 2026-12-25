import type { JSX } from 'preact';
import type { Choice } from './choice.js';
import { Icon } from './icon.js';

interface FilterChipProps<Value extends string> {
  /** What is filtered: "Family". The chip says so until something is chosen. */
  readonly label: string;
  /** The entry that takes the filter away: "All families". */
  readonly all: string;
  readonly choices: readonly Choice<Value>[];
  readonly chosen: Value | undefined;
  readonly onChoose: (value: Value | undefined) => void;
}

export const FilterChip = <Value extends string>({ label, all, choices, chosen, onChoose }: FilterChipProps<Value>): JSX.Element => (
  <span class="select" data-chosen={chosen !== undefined}>
    <select
      class="control"
      aria-label={label}
      value={chosen ?? ''}
      onChange={(event) => onChoose(event.currentTarget.value === '' ? undefined : (event.currentTarget.value as Value))}
    >
      <option value="">{chosen === undefined ? label : all}</option>
      {choices.map((choice) => (
        <option key={choice.value} value={choice.value} disabled={choice.disabled}>{choice.label}</option>
      ))}
    </select>
    <Icon name="open" />
  </span>
);
