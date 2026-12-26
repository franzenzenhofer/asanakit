import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { figureWords, type FigureCaption } from '../engine/figure-words.js';
import { figurePicture, type Company, type FigurePicture, type FigureView, type Size, type StyleId } from '../engine/render.js';
import { chosenStyle } from '../store/chosen.js';
import { SideKey } from './side-key.js';
import { useShownSize } from './use-shown-size.js';

interface FigureProps extends Company {
  readonly view: FigureView;
  /** `thumb` in a row, `sample` in a chooser, `tile` in the index, `stage` for the one figure a screen is about. */
  readonly place: 'thumb' | 'sample' | 'tile' | 'stage';
  /** What stands beside the figure, or what a sheet says about it. Without it the figure says its name itself. */
  readonly caption?: FigureCaption;
  /** Which limbs are the right ones, on a line below the ground. A thumb is too small for it. */
  readonly sideKey?: boolean;
}

/** What a picture depends on, for the views it is compared with: they are new objects at every call. */
const looksOf = ({ beside = [], inTurnWith }: Company): string =>
  JSON.stringify([beside, inTurnWith === undefined ? [] : [inTurnWith]].map((views) => views.map(({ pose, hash, camera, style, side }) => [hash ?? pose, camera, style, side])));

/** The figures it is compared with follow the same rule, or the two would not get one scale. */
const companyIn = (style: StyleId, { beside, inTurnWith }: Company): Company =>
  ({ beside: beside?.map((view) => ({ style, ...view })), inTurnWith: inTurnWith && { style, ...inTurnWith } });

/** Drawn again only when something in it changes. A pose without a hash has changed when it is another object. */
const usePicture = (view: FigureView, size: Size | undefined, company: Company): FigurePicture | undefined => {
  const chosen = chosenStyle.value;
  const { pose, hash, camera, style = chosen, side } = view;
  return useMemo(
    () => (size === undefined || style === undefined ? undefined : figurePicture({ ...view, style }, size, companyIn(chosen ?? style, company))),
    [hash ?? pose, JSON.stringify(camera), style, chosen, side, size, looksOf(company)],
  );
};

/**
 * A pose, drawn by the engine in the size of its place. The place is there from the start, so nothing on the page moves when
 * the figure appears, and it is drawn only while it is on the screen or near it. A view without a style, so every one that is
 * not from a sheet, has the style of the settings.
 *
 * The SVG is part of the page and not an <img>: an image could not write with the typeface of the page, and in the editor a
 * finger has to find the bones. For a screen reader the whole is one image with the words of `figureWords`.
 */
export const Figure = ({ view, place, caption, sideKey = false, beside, inTurnWith }: FigureProps): JSX.Element => {
  const drawing = useRef<HTMLSpanElement>(null);
  const picture = usePicture(view, useShownSize(drawing), { beside, inTurnWith });
  return (
    <span class={`figure figure-${place}`} role="img" aria-label={figureWords(view, caption)}>
      <span ref={drawing} class="figure-drawing" aria-hidden="true" dangerouslySetInnerHTML={{ __html: picture?.svg ?? '' }} />
      {sideKey && <SideKey picture={picture} view={view} />}
    </span>
  );
};
