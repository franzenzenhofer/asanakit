import type { ComponentChildren, JSX } from 'preact';
import type { FigureView } from '../engine/render.js';
import { Figure } from './figure.js';
import { IconButton } from './icon-button.js';
import { useLongPress } from './use-long-press.js';

interface IndexCardProps {
  readonly href: string;
  /** Its names are those of the pose. */
  readonly view: FigureView;
  /** The plus at its corner, or a long press on the card. */
  readonly onAdd: () => void;
  /** A line below the names, such as "Mine" or "Shared with you". */
  readonly children?: ComponentChildren;
}

/**
 * One asana in the index: drawing and names are one link, and the plus stands beside it. The drawing stands above the names and is
 * heard after them. Put it into a `<ul class="index">`.
 */
export const IndexCard = ({ href, view, onAdd, children }: IndexCardProps): JSX.Element => (
  <li class="index-item">
    <a class="card index-card" href={href} draggable={false} {...useLongPress(onAdd)}>
      <span class="index-name">{view.pose.name}</span>
      {view.pose.sanskrit !== undefined && <i class="index-sanskrit" lang="sa-Latn">{view.pose.sanskrit}</i>}
      {children}
      <Figure view={view} place="tile" caption="beside" sideKey />
    </a>
    <IconButton icon="plus" label={`Add ${view.pose.name} to a sheet`} onClick={onAdd} />
  </li>
);
