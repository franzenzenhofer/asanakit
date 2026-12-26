import type { JSX } from 'preact';
import { Button } from './button.js';

interface CloseNamesProps {
  /** What `search` gives as `closest`. */
  readonly names: readonly { readonly name: string; readonly pose: { readonly sanskrit?: string | undefined } }[];
  readonly onChoose: (name: string) => void;
}

/** Offers the names that were perhaps meant when a search finds nothing. Nothing at all when none is close. */
export const CloseNames = ({ names, onChoose }: CloseNamesProps): JSX.Element | null => {
  if (names.length === 0) return null;
  return (
    <>
      <p>Did you mean</p>
      <ul class="close-names">
        {names.map(({ name, pose }) => (
          <li key={name}>
            <Button onClick={() => onChoose(name)}>{name === pose.sanskrit ? <i lang="sa-Latn">{name}</i> : name}</Button>
          </li>
        ))}
      </ul>
    </>
  );
};
