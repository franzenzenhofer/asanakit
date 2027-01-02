import type { JSX } from 'preact';
import { Icon } from './icon.js';
import { ownerWords, type Marked, type MarkForm } from './owner-words.js';

interface OwnerMarkProps {
  readonly of: Marked;
  readonly form?: MarkForm;
  /** Where the original can be seen. Leave it out inside a link or a button. */
  readonly original?: string | undefined;
}

/** Whose this is, beside every name, and the way to what it was made from. What belongs to the Library has no mark. All of its look is in `owner-mark.css`. */
export const OwnerMark = ({ of, form = 'full', original }: OwnerMarkProps): JSX.Element | null => {
  const words = ownerWords(of, form);
  if (words === undefined) return null;
  const isOwn = of !== 'draft' && of.origin === 'made-here';
  return (
    <span class="owner-mark" data-form={form}>
      <span class="owner-words">{isOwn && <span class="owner-dot" />}<span>{words}</span></span>
      {original !== undefined && <a class="owner-original" href={original}>View original{form === 'page' && <Icon name="forward" />}</a>}
    </span>
  );
};
