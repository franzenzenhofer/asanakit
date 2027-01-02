import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { IconButton } from './icon-button.js';
import { Icon } from './icon.js';

interface SearchFieldProps {
  /** Names the field: "Search 140 asanas". */
  readonly label: string;
  /** What stands in it while it is empty. Without it the label. */
  readonly hint?: string;
  readonly value: string;
  readonly onInput: (value: string) => void;
}

/** The results are there with every letter, so Enter only takes the keyboard of a phone away. */
export const SearchField = ({ label, hint = label, value, onInput }: SearchFieldProps): JSX.Element => {
  const input = useRef<HTMLInputElement>(null);
  const clear = (): void => {
    onInput('');
    input.current?.focus();
  };
  return (
    <div class="search" role="search">
      <Icon name="search" />
      <input
        ref={input}
        class="control"
        type="search"
        aria-label={label}
        placeholder={hint}
        value={value}
        enterkeyhint="search"
        onKeyDown={({ key, currentTarget }) => { if (key === 'Enter') currentTarget.blur(); }}
        onInput={(event) => onInput(event.currentTarget.value)}
      />
      {value !== '' && <IconButton icon="close" label="Clear search" onClick={clear} />}
    </div>
  );
};
