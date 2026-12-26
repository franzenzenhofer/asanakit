import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { IconButton } from './icon-button.js';
import { Icon } from './icon.js';

interface SearchFieldProps {
  /** Names the field and stands in it while it is empty: "Search 134 asanas". */
  readonly label: string;
  readonly value: string;
  readonly onInput: (value: string) => void;
}

export const SearchField = ({ label, value, onInput }: SearchFieldProps): JSX.Element => {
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
        placeholder={label}
        value={value}
        onInput={(event) => onInput(event.currentTarget.value)}
      />
      {value !== '' && <IconButton icon="close" label="Clear search" onClick={clear} />}
    </div>
  );
};
