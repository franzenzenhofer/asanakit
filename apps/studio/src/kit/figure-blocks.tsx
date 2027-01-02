import type { JSX } from 'preact';
import type { HashedPose } from '../engine/library.js';
import { STYLE_IDS } from '../engine/render.js';
import { Button } from '../ui/button.js';
import { Checkbox } from '../ui/checkbox.js';
import { Figure } from '../ui/figure.js';
import { Icon } from '../ui/icon.js';
import { AsanaRow, AsanaTile } from '../ui/asana-tile.js';
import { CardName } from '../ui/card.js';
import { ObjectRow } from '../ui/object-row.js';
import { OwnerMark } from '../ui/owner-mark.js';
import { Tally } from '../ui/tally.js';
import { findAsana } from './find-asana.js';

/** A long name with Sanskrit marks, a tall figure, a low one, one that balances, and one seen from above. */
const ROW = [
  'triang-mukha-eka-pada-paschimottanasana', 'virabhadrasana-b', 'vrksasana', 'savasana', 'bakasana', 'supta-baddha-konasana',
] as const;

const CAMERAS = ['front', 'back', 'left', 'right', 'three-quarter', 'top'] as const;

const STEP = { numbers: [2], name: 'Warrior II', sides: ['left', 'right'], hold: { breaths: 5 }, note: 'Soften the shoulders.' } as const;

/** Every place but the tile, and every camera, side and style. */
const FigurePlaces = ({ asanas, warrior }: { readonly asanas: readonly HashedPose[]; readonly warrior: HashedPose }): JSX.Element => (
  <section>
    <h2>Figures in a list, and in a chooser</h2>
    {asanas.map((asana) => <Figure key={asana.hash} view={asana} place="thumb" />)}
    {CAMERAS.map((camera) => <Figure key={camera} view={{ ...warrior, camera }} place="sample" />)}
    <h2>The other side, and the styles</h2>
    <Figure view={{ ...warrior, side: 'right' }} place="sample" />
    {STYLE_IDS.map((style) => <Figure key={style} view={{ ...warrior, style }} place="sample" />)}
    <h2>On a stage</h2>
    <Figure view={warrior} place="stage" caption={STEP} sideKey />
    <h2>Strokes for 1, 5, 7 and 10 breaths</h2>
    {[1, 5, 7, 10].map((count) => <Tally key={count} count={count} />)}
  </section>
);

const nothing = (): void => undefined;

/** One that opens, one that is picked, and one with a command and no figure. */
const SHEET = { kind: 'sheet', name: 'Tuesday beginners' } as const;

const Rows = ({ asana }: { readonly asana: HashedPose }): JSX.Element => {
  const cover = <Figure view={asana} place="thumb" caption="beside" />;
  return (
    <section>
      <h2>Rows of a list</h2>
      <ul class="object-rows">
        <ObjectRow cover={cover} name={<a class="object-name" href="#row">{asana.pose.name}</a>} end={<Icon name="forward" />}>
          <OwnerMark of={{ ...SHEET, origin: 'made-here', from: 'Hatha Beginner Flow' }} original="#origin" />
          <p>Changed today</p>
        </ObjectRow>
        <ObjectRow cover={cover} name={<Checkbox label={asana.pose.name} checked onToggle={nothing} />}><OwnerMark of={{ ...SHEET, origin: 'received' }} /></ObjectRow>
        <ObjectRow cover={null} name={<span class="object-name">New sheet</span>} end={<Button onClick={nothing}>Restore</Button>}><p>No steps yet</p></ObjectRow>
      </ul>
    </section>
  );
};

export const FigureBlocks = ({ poses }: { readonly poses: ReadonlyMap<string, HashedPose> }): JSX.Element => {
  const find = (id: string): HashedPose => findAsana(poses, id);
  const asanas = ROW.map(find);
  return (
    <>
      <h2>Asanas as tiles, and as rows</h2>
      <ul class="tiles">{asanas.map((asana) => <AsanaTile key={asana.hash} view={asana} name={<CardName href="#card">{asana.pose.name}</CardName>} />)}</ul>
      <ul class="card asana-rows">{asanas.map((asana) => <AsanaRow key={asana.hash} view={asana} name={<CardName href="#row">{asana.pose.name}</CardName>} />)}</ul>
      <Rows asana={find('virabhadrasana-b')} />
      <FigurePlaces asanas={asanas} warrior={find('virabhadrasana-b')} />
    </>
  );
};
