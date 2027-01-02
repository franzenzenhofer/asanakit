import { createContext, type JSX } from 'preact';
import { useContext, useMemo, useRef } from 'preact/hooks';
import { figureWords, type FigureCaption } from '../engine/figure-words.js';
import { figurePicture, type Company, type FigurePicture, type FigureView, type Size, type StyledView, type StyleId } from '../engine/render.js';
import { chosenStyle } from '../store/chosen.js';
import { SideKey } from './side-key.js';
import { useShownSize } from './use-shown-size.js';

/** Around a screen that shows a part of a sheet: every figure in it has the style of the sheet, whatever the settings say. */
export const SheetStyle = createContext<StyleId | undefined>(undefined);

interface FigureProps extends Company<FigureView> {
  readonly view: FigureView;
  /** `step` on the ground of a sheet that is read, `card` in the row of figures on the card of a sheet, `row` beside the name of an asana on its card, `thumb` in a row, `sample` in the row of a step and in a chooser, `tile` in the index, `stage` for the one figure a screen is about. */
  readonly place: 'step' | 'card' | 'row' | 'thumb' | 'sample' | 'tile' | 'stage';
  /** What stands beside the figure, or what a sheet says about it. Without it the figure says its name itself. */
  readonly caption?: FigureCaption;
  /** Which limbs are the right ones, on a line below the ground. A thumb is too small for it. */
  readonly sideKey?: boolean;
}

/** What a picture depends on, for the views it is compared with: they are new objects at every call. */
const looksOf = ({ beside = [], inTurnWith, room, fills = false }: Company<FigureView>): string =>
  JSON.stringify(room ?? [fills, ...[beside, inTurnWith === undefined ? [] : [inTurnWith]].map((views) => views.map(({ pose, hash, camera, style, side, ground }) => [hash ?? pose, camera, style, side, ground]))]);

/** Undefined when nobody knows in which style. */
const styled = (view: FigureView, chosen: StyleId | undefined): StyledView | undefined => {
  const { style = chosen } = view;
  return style && { ...view, style };
};

/** With the figures it is compared with, because they get one scale. When one of them has no style, none of them is drawn. */
const pictureOf = (view: FigureView, size: Size, { beside = [], inTurnWith, room, fills, chosen }: Company<FigureView> & { readonly chosen: StyleId | undefined }): FigurePicture | undefined => {
  const [drawn, other] = [styled(view, chosen), inTurnWith && styled(inTurnWith, chosen)];
  const others = beside.flatMap((one) => styled(one, chosen) ?? []);
  if (drawn === undefined || others.length < beside.length || (inTurnWith !== undefined && other === undefined)) return undefined;
  return figurePicture(drawn, size, { beside: others, inTurnWith: other, room, fills });
};

/** Drawn again only when something in it changes. A pose without a hash has changed when it is another object. */
const usePicture = (view: FigureView, size: Size | undefined, company: Company<FigureView>): FigurePicture | undefined => {
  const chosen = useContext(SheetStyle) ?? chosenStyle.value;
  const { pose, hash, camera, style, side, ground } = view;
  return useMemo(
    () => size && pictureOf(view, size, { ...company, chosen }),
    [hash ?? pose, JSON.stringify(camera), style, chosen, side, ground, size, looksOf(company)],
  );
};

/**
 * A pose, drawn by the engine in the size of its place. The place is there from the start, so nothing on the page moves when
 * the figure appears, and it is drawn only while it is on the screen or near it. A view without a style, so every one that is
 * not from a sheet, has the one of the sheet around it (`SheetStyle`) or of the settings. As long as there are none, its place stays empty.
 *
 * The SVG is part of the page and not an <img>: an image could not write with the typeface of the page, and in the editor a
 * finger has to find the bones. For a screen reader the whole is one image with the words of `figureWords`.
 */
export const Figure = ({ view, place, caption, sideKey = false, beside, inTurnWith, room, fills }: FigureProps): JSX.Element => {
  const drawing = useRef<HTMLSpanElement>(null);
  const picture = usePicture(view, useShownSize(drawing), { beside, inTurnWith, room, fills });
  return (
    <span class={`figure figure-${place}`} role="img" aria-label={figureWords(view, caption)}>
      <span ref={drawing} class="figure-drawing" aria-hidden="true" dangerouslySetInnerHTML={{ __html: picture?.svg ?? '' }} />
      {sideKey && <SideKey picture={picture} view={view} />}
    </span>
  );
};
