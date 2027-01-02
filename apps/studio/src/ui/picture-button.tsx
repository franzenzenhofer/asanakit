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
  /** What is missing for it, when it can do nothing now. It keeps its place and the focus, and ignores a press. */
  readonly needs?: string | undefined;
  readonly onClick: () => void;
}

/** Something to choose by its picture, with its name below. The name is heard first. Put it into a `picture-row` or a `picture-grid`. */
export const PictureButton = ({ view, name, note, isChosen, needs, onClick }: PictureButtonProps): JSX.Element => (
  <button type="button" class="card picture" aria-pressed={isChosen} aria-disabled={needs !== undefined} onClick={pressed(() => { if (needs === undefined) onClick(); })}>
    <span class="picture-name">{name}</span>
    {note !== undefined && <span class="picture-note">{note}</span>}
    {needs !== undefined && <span class="picture-note">{needs}</span>}
    <Figure view={view} place="sample" caption="beside" sideKey />
  </button>
);
