import type { JSX, RefObject } from 'preact';
import type { FigureView } from '../../engine/render.js';
import { Figure } from '../../ui/figure.js';
import { coverWords, useCover, type Cover, type Pictured } from '../my-work/cover.js';

export interface Side {
  readonly label: string;
  readonly work: Pictured;
}

const viewOf = (cover: Cover): FigureView | undefined => (typeof cover === 'string' ? undefined : cover);

/** Two versions of one asana are seen from one camera, that of the first. Covers of two sheets may be two asanas, and each keeps its own. */
export const seenAlike = (views: readonly (FigureView | undefined)[]): readonly (FigureView | undefined)[] => {
  const camera = views[0]?.camera ?? views[0]?.pose.camera;
  return views.map((view) => view && { ...view, ...(camera === undefined ? {} : { camera }) });
};

interface SideBySideProps {
  readonly sides: readonly [Side, Side];
  /** `tile` where the two are what the page is about, `sample` beside a question. */
  readonly place: 'tile' | 'sample';
}

interface Seen {
  readonly label: string;
  /** Undefined where there is nothing to draw. */
  readonly view: FigureView | undefined;
  /** Why there is no figure. */
  readonly missing?: string | undefined;
  readonly figurePlace?: RefObject<HTMLSpanElement>;
}

interface TwoFiguresProps extends Pick<SideBySideProps, 'place'> {
  readonly figures: readonly [Seen, Seen];
  /** Whether the names beside the figures say already which asana they show. */
  readonly isAsana: boolean;
}

/** Two figures at one scale and on one floor. */
export const TwoFigures = ({ figures, place, isAsana }: TwoFiguresProps): JSX.Element => (
  <div class={`side-by-side side-by-side-${place}`}>
    {figures.map(({ label, view, missing, figurePlace }, index) => {
      const beside = figures.flatMap((other, at) => (other.view === undefined || at === index ? [] : [other.view]));
      return (
        <figure key={label} class="version">
          <span ref={figurePlace ?? null} class="version-figure">
            {view && <Figure view={view} place={place} beside={beside} sideKey={place === 'tile'} {...(isAsana ? { caption: 'beside' as const } : {})} />}
          </span>
          <figcaption>{label}{missing !== undefined && `. ${missing}`}</figcaption>
        </figure>
      );
    })}
  </div>
);

/** Two versions of an asana or a sheet. Neither is drawn before both are known, or the first would jump. */
export const SideBySide = ({ sides: [one, other], place }: SideBySideProps): JSX.Element => {
  const placed = [useCover(one.work), useCover(other.work)] as const;
  const isKnown = placed.every(({ cover }) => cover !== undefined);
  const isAsana = one.work.pose !== undefined;
  const covers = placed.map(({ cover }) => viewOf(cover));
  const views = isAsana ? seenAlike(covers) : covers;
  const seen = ({ label }: Side, at: 0 | 1): Seen =>
    ({ label, view: isKnown ? views[at] : undefined, missing: coverWords(placed[at].cover), figurePlace: placed[at].coverPlace });
  return <TwoFigures place={place} isAsana={isAsana} figures={[seen(one, 0), seen(other, 1)]} />;
};
