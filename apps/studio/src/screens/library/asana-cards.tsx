import type { JSX } from 'preact';
import { formatRoute } from '../../router.js';
import { AsanaRow, AsanaTile } from '../../ui/asana-tile.js';
import { CardName } from '../../ui/card.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { Section } from '../../ui/section.js';
import { shelfWords } from './filters.js';
import type { Shelf, Shown } from './find.js';

const Name = ({ asana: { id, view } }: { readonly asana: Shown }): JSX.Element => <CardName href={formatRoute({ page: 'asana', id })}>{view.pose.name}</CardName>;

const markOf = ({ origin, view }: Shown): JSX.Element | undefined =>
  (origin === 'library' ? undefined : <OwnerMark of={{ kind: 'pose', origin, name: view.pose.name }} form="short" />);

/** Below the chip "Yours" a dot is enough to see. What was shared says so there too. */
const dotOf = (asana: Shown): JSX.Element | undefined =>
  (asana.origin === 'made-here' ? <span class="owner-dot"><span class="visually-hidden">Yours</span></span> : markOf(asana));

interface TilesProps {
  readonly asanas: readonly Shown[];
  /** All of them stand below the chip "Yours". */
  readonly areYours?: boolean;
}

/** To look through. */
export const Tiles = ({ asanas, areYours = false }: TilesProps): JSX.Element => (
  <ul class="tiles">{asanas.map((asana) => <AsanaTile key={`${asana.origin} ${asana.id}`} view={asana.view} name={<Name asana={asana} />} mark={areYours ? dotOf(asana) : markOf(asana)} />)}</ul>
);

/** What a search has found. */
export const Rows = ({ asanas }: { readonly asanas: readonly Shown[] }): JSX.Element => (
  <ul class="card asana-rows">{asanas.map((asana) => <AsanaRow key={`${asana.origin} ${asana.id}`} view={asana.view} name={<Name asana={asana} />} mark={markOf(asana)} />)}</ul>
);

export const Shelves = ({ shelves }: { readonly shelves: readonly Shelf[] }): JSX.Element => (
  <>{shelves.map(({ family, asanas }) => <Section key={family} title={shelfWords(family)}><Tiles asanas={asanas} /></Section>)}</>
);
