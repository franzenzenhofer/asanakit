import type { ComponentChildren, JSX } from 'preact';
import type { FigureView } from '../engine/render.js';
import { Figure } from './figure.js';
import { Icon } from './icon.js';

interface AsanaTileProps {
  readonly view: FigureView;
  /** The name, which covers the whole tile: a `CardName`, or a check box while somebody selects. */
  readonly name: ComponentChildren;
  /** Whose it is. */
  readonly mark?: ComponentChildren;
}

/** An asana to find by its figure: the name below it, and nothing else. The figure says no more than the name does, so it is silent. Put it into a `<ul class="tiles">`. */
export const AsanaTile = ({ view, name, mark }: AsanaTileProps): JSX.Element => (
  <li class="card asana-tile">
    <span aria-hidden="true"><Figure view={view} place="tile" caption="beside" fills="floor" /></span>
    {name}
    {mark}
  </li>
);

/** An asana found by its name: both names beside a small figure. Put it into a `<ul class="card asana-rows">`. */
export const AsanaRow = ({ view, name, mark }: AsanaTileProps): JSX.Element => (
  <li class="asana-row">
    <span aria-hidden="true"><Figure view={view} place="row" caption="beside" /></span>
    <div class="card-words">
      {name}
      {mark ?? (view.pose.sanskrit !== undefined && <i class="asana-sanskrit" lang="sa-Latn">{view.pose.sanskrit}</i>)}
    </div>
    <Icon name="forward" />
  </li>
);
