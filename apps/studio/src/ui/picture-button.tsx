import type { JSX } from 'preact';
import type { FigureView } from '../engine/render.js';
import { pressed } from './button.js';
import { Figure } from './figure.js';

interface PictureButtonProps {
  readonly view: FigureView;
  readonly name: string;
  /** A second line below the name. */
  readonly note?: string | undefined;
  /** Whether what it stands for is there now. Leave it out for a command that only does something. */
  readonly isChosen?: boolean;
  readonly onClick: () => void;
}

/** Something to choose by its picture, with its name below. Put it into a `picture-row` or a `picture-grid`. */
export const PictureButton = ({ view, name, note, isChosen, onClick }: PictureButtonProps): JSX.Element => (
  <button type="button" class="picture" aria-pressed={isChosen} onClick={pressed(onClick)}>
    <Figure view={view} place="sample" caption="beside" sideKey />
    <span class="picture-name">{name}</span>
    {note !== undefined && <span class="picture-note">{note}</span>}
  </button>
);
