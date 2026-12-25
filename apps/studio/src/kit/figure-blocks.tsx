import type { JSX } from 'preact';
import type { HashedPose } from '../engine/library.js';
import { Figure } from '../ui/figure.js';
import { FigureCard } from './figure-card.js';

/** A long name with Sanskrit marks, a tall figure, a low one, one that balances, and one seen from above. */
const ROW = [
  'triang-mukha-eka-pada-paschimottanasana', 'virabhadrasana-b', 'vrksasana', 'savasana', 'bakasana', 'supta-baddha-konasana',
] as const;

const CAMERAS = ['front', 'back', 'left', 'right', 'three-quarter', 'top'] as const;

const STYLES = ['stick', 'blueprint', 'silhouette', 'anatomy'] as const;

const STEP = { number: 2, sides: ['left', 'right'], hold: { breaths: 5 }, note: 'Soften the shoulders.' } as const;

/** Every place but the tile, and every camera, side and style. */
const FigurePlaces = ({ asanas, warrior }: { readonly asanas: readonly HashedPose[]; readonly warrior: HashedPose }): JSX.Element => (
  <section>
    <h2>Figures in a list, and in a chooser</h2>
    {asanas.map((asana) => <Figure key={asana.hash} view={asana} place="thumb" />)}
    {CAMERAS.map((camera) => <Figure key={camera} view={{ ...warrior, camera }} place="sample" />)}
    <h2>The other side, and the styles</h2>
    <Figure view={{ ...warrior, side: 'right' }} place="sample" />
    {STYLES.map((style) => <Figure key={style} view={{ ...warrior, style }} place="sample" />)}
    <h2>On a stage</h2>
    <Figure view={warrior} place="stage" caption={STEP} sideKey />
  </section>
);

export const FigureBlocks = ({ poses }: { readonly poses: ReadonlyMap<string, HashedPose> }): JSX.Element => {
  const find = (id: string): HashedPose => {
    const found = poses.get(id);
    if (found === undefined) throw new Error(`The library has no asana "${id}".`);
    return found;
  };
  const asanas = ROW.map(find);
  return (
    <>
      <h2>Figures in the index</h2>
      <div class="cards">{asanas.map((asana) => <FigureCard key={asana.hash} asana={asana} />)}</div>
      <FigurePlaces asanas={asanas} warrior={find('virabhadrasana-b')} />
    </>
  );
};
