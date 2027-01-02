import type { JSX } from 'preact';
import { formatRoute } from '../../router.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import type { OpenAsana } from './open-asana.js';

interface HeadProps {
  readonly id: string;
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly asana: OpenAsana | undefined;
  /** Whether it was changed on this device and the change is not saved yet. */
  readonly isUnfinished: boolean;
}

/** Whose it is, and the way to what it was made from. */
const Marks = ({ id, asana: { view, origin, parent }, isUnfinished }: Pick<HeadProps, 'id' | 'isUnfinished'> & { readonly asana: OpenAsana }): JSX.Element => (
  <div class="asana-marks">
    <OwnerMark of={{ kind: 'pose', origin, name: view.pose.name }} form="page" original={parent && formatRoute({ page: 'asana-origin', id })} />
    {isUnfinished && <OwnerMark of="draft" form="page" />}
  </div>
);

/** Its names, and below them what is to be known about this one. */
export const AsanaHead = ({ id, title, asana, isUnfinished }: HeadProps): JSX.Element => (
  <header class="asana-head">
    <h1 tabIndex={-1}>{title}</h1>
    {asana?.view.pose.sanskrit !== undefined && <p class="asana-sanskrit" lang="sa-Latn">{asana.view.pose.sanskrit}</p>}
    {asana !== undefined && <Marks id={id} asana={asana} isUnfinished={isUnfinished} />}
  </header>
);
