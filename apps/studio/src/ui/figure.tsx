import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { figureWords, type FigureCaption } from '../engine/figure-words.js';
import { figurePicture, type FigurePicture, type FigureView, type Size } from '../engine/render.js';
import { SideKey } from './side-key.js';
import { useShownSize } from './use-shown-size.js';

interface FigureProps {
  readonly view: FigureView;
  /** `thumb` in a row, `sample` in a chooser, `tile` in the index, `stage` for the one figure a screen is about. */
  readonly place: 'thumb' | 'sample' | 'tile' | 'stage';
  /** What stands beside the figure, or what a sheet says about it. Without it the figure says its name itself. */
  readonly caption?: FigureCaption;
  /** Which limbs are the right ones, on a line below the ground. A thumb is too small for it. */
  readonly sideKey?: boolean;
  /** The figures it is compared with, in places of the same size. They all get one scale and one floor. */
  readonly beside?: readonly FigureView[];
}

const NOBODY: readonly FigureView[] = [];

/** What a picture depends on, for the views beside it: they come in a new list at every call. */
const looksOf = (views: readonly FigureView[]): string =>
  JSON.stringify(views.map(({ pose, hash, camera, style, side }) => [hash ?? pose, camera, style, side]));

/** Drawn again only when something in it changes. A pose without a hash has changed when it is another object. */
const usePicture = (view: FigureView, size: Size | undefined, beside: readonly FigureView[]): FigurePicture | undefined => {
  const { pose, hash, camera, style, side } = view;
  return useMemo(
    () => (size === undefined ? undefined : figurePicture(view, size, beside)),
    [hash ?? pose, JSON.stringify(camera), style, side, size, looksOf(beside)],
  );
};

/**
 * A pose, drawn by the engine in the size of its place. The place is there from the start, so nothing on the page moves when
 * the figure appears, and it is drawn only while it is on the screen or near it.
 *
 * The SVG is part of the page and not an <img>: an image could not write with the typeface of the page, and in the editor a
 * finger has to find the bones. For a screen reader the whole is one image with the words of `figureWords`.
 */
export const Figure = ({ view, place, caption, sideKey = false, beside = NOBODY }: FigureProps): JSX.Element => {
  const drawing = useRef<HTMLSpanElement>(null);
  const picture = usePicture(view, useShownSize(drawing), beside);
  return (
    <span class={`figure figure-${place}`} role="img" aria-label={figureWords(view, caption)}>
      <span ref={drawing} class="figure-drawing" aria-hidden="true" dangerouslySetInnerHTML={{ __html: picture?.svg ?? '' }} />
      {sideKey && <SideKey picture={picture} />}
    </span>
  );
};
