import type { ComponentChildren, JSX } from 'preact';
import { CloseNames } from '../../ui/close-names.js';

interface NothingFoundProps extends Readonly<Parameters<typeof CloseNames>[0]> {
  readonly words: string;
  /** The ways out. */
  readonly children: ComponentChildren;
}

/** The empty index. */
export const NothingFound = ({ words, names, onChoose, children }: NothingFoundProps): JSX.Element => (
  <div class="index-nothing">
    {/* The status line above has said it aloud. */}
    <p aria-hidden="true">{words}</p>
    <CloseNames names={names} onChoose={onChoose} />
    <div class="index-ways">{children}</div>
  </div>
);
