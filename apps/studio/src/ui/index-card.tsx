import type { ComponentChildren, JSX } from 'preact';
import type { FigureView } from '../engine/render.js';
import { Figure } from './figure.js';

interface IndexCardProps {
  readonly href: string;
  /** Its names are those of the pose. */
  readonly view: FigureView;
  /** A line below the names, such as "Mine" or "Shared with you". */
  readonly children?: ComponentChildren;
}

/**
 * One asana in the index: drawing and names are one link. The drawing stands above the names and is heard after them. Put it into a
 * `<ul class="index">`.
 */
export const IndexCard = ({ href, view, children }: IndexCardProps): JSX.Element => (
  <li>
    <a class="index-card" href={href}>
      <span class="index-name">{view.pose.name}</span>
      {view.pose.sanskrit !== undefined && <i class="index-sanskrit" lang="sa-Latn">{view.pose.sanskrit}</i>}
      {children}
      <Figure view={view} place="tile" caption="beside" sideKey />
    </a>
  </li>
);
