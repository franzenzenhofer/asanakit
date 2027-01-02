import type { ComponentChildren, JSX, RefObject } from 'preact';
import type { FigureView } from '../../engine/render.js';
import { formatRoute } from '../../router.js';
import { Card, CardName } from '../../ui/card.js';
import { Figure } from '../../ui/figure.js';
import { GroundUnder } from '../../ui/ground.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { coverWords, useCover, type Work } from '../my-work/cover.js';
import { viewOf } from '../object-route.js';
import { countWords } from '../words.js';
import type { ListedDraft } from './load-home.js';

interface RowProps {
  readonly href: string;
  readonly name: string;
  readonly view: FigureView | undefined;
  readonly figurePlace?: RefObject<HTMLSpanElement>;
  readonly children: ComponentChildren;
}

/** The figure stands on the ground, and the words beside it. The name says enough, so the figure is silent. */
const Row = ({ href, name, view, children, ...places }: RowProps): JSX.Element => (
  <li>
    <Card layout="beside" figure={<>{view !== undefined && <Figure view={view} place="sample" caption="beside" />}<GroundUnder view={view} /></>} {...places} isSilent>
      <CardName href={href}>{name}</CardName>
      {children}
    </Card>
  </li>
);

export const SheetRow = ({ work }: { readonly work: Work }): JSX.Element => {
  const { object: { kind, origin }, name, from, steps = 0 } = work;
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  const view = cover === undefined || typeof cover === 'string' ? undefined : { ...cover, ground: 'page' as const };
  return (
    <Row href={formatRoute(viewOf(work.object))} name={name} view={view} figurePlace={coverPlace}>
      <OwnerMark of={{ kind, origin, name, from }} />
      {steps > 0 && <span>{countWords(steps, 'step')}</span>}
      {missing !== undefined && <span>{missing}</span>}
    </Row>
  );
};

export const DraftRow = ({ draft: { name, href, view } }: { readonly draft: ListedDraft }): JSX.Element => (
  <Row href={href} name={name} view={view}><OwnerMark of="draft" /></Row>
);
