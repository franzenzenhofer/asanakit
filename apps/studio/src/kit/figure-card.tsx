import type { JSX } from 'preact';
import type { HashedPose } from '../engine/library.js';
import { Figure } from '../ui/figure.js';

/** A tile of the index as the design describes it, to look at the figure in it. */
export const FigureCard = ({ asana }: { readonly asana: HashedPose }): JSX.Element => (
  <div class="card">
    <Figure view={asana} place="tile" caption="beside" sideKey />
    <span class="card-name">{asana.pose.name}</span>
    {asana.pose.sanskrit !== undefined && <i class="card-sanskrit" lang="sa-Latn">{asana.pose.sanskrit}</i>}
  </div>
);
