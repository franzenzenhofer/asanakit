import type { JSX } from 'preact';
import type { FigureView } from '../../engine/render.js';
import { Figure } from '../../ui/figure.js';
import { coverWords, useCover, type Cover, type Pictured } from '../my-work/cover.js';

export interface Side {
  readonly label: string;
  readonly work: Pictured;
}

const viewOf = (cover: Cover): FigureView | undefined => (typeof cover === 'string' ? undefined : cover);

/** Two versions of one asana are seen from one camera, that of the first. Covers of two sheets may be two asanas, and each keeps its own. */
const seenAlike = (views: readonly (FigureView | undefined)[]): readonly (FigureView | undefined)[] => {
  const camera = views[0]?.camera ?? views[0]?.pose.camera;
  return views.map((view) => view && { ...view, ...(camera === undefined ? {} : { camera }) });
};

interface SideBySideProps {
  readonly sides: readonly [Side, Side];
  /** `tile` where the two are what the page is about, `sample` beside a question. */
  readonly place: 'tile' | 'sample';
}

/** Two versions of an asana or a sheet, drawn at one scale and on one floor. Neither is drawn before both are known, or the first would jump. */
export const SideBySide = ({ sides, place }: SideBySideProps): JSX.Element => {
  const [one, other] = sides;
  const placed = [useCover(one.work), useCover(other.work)];
  const isKnown = placed.every(({ cover }) => cover !== undefined);
  const covers = placed.map(({ cover }) => viewOf(cover));
  const views = one.work.pose === undefined ? covers : seenAlike(covers);
  return (
    <div class={`side-by-side side-by-side-${place}`}>
      {sides.map(({ label, work }, index) => {
        const [view, missing] = [views[index], coverWords(placed[index]?.cover)];
        const beside = views.flatMap((seen, at) => (seen === undefined || at === index ? [] : [seen]));
        return (
          <figure key={label} class="version">
            <span ref={placed[index]?.coverPlace ?? null} class="version-figure">
              {isKnown && view && <Figure view={view} place={place} beside={beside} sideKey={place === 'tile'} {...(work.pose === undefined ? {} : { caption: 'beside' as const })} />}
            </span>
            <figcaption>{label}{missing !== undefined && `. ${missing}`}</figcaption>
          </figure>
        );
      })}
    </div>
  );
};
