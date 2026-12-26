import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { dotsIn, type Dot, type PulledPicture } from '../../engine/dots.js';
import { isPlanted, twinOf, type PartId } from '../../engine/drag.js';
import type { PlacedContent } from '../../engine/frame.js';
import { roomToPull, type StyledView } from '../../engine/render.js';
import type { Session } from '../../store/session.js';
import { useShownSize } from '../../ui/use-shown-size.js';
import type { Moving } from './use-moving.js';
import { usePull, useStillPage } from './use-pull.js';

/** The room for the figure and as far as it reaches, or none when nobody knows its style. While somebody pulls it is the one from before, or the dot would leave the finger. */
export const useRoomToPull = (view: StyledView | undefined, inTurnWith: StyledView | undefined, moving: Moving | undefined): PlacedContent | undefined => {
  const isPulling = moving?.isPulling ?? false;
  const held = useRef<PlacedContent>();
  const looks = JSON.stringify([view, inTurnWith].map((one) => one && { ...one, pose: undefined }));
  const fitted = useMemo(
    () => (isPulling && held.current !== undefined ? held.current : view && roomToPull(view, inTurnWith)),
    [isPulling, isPulling ? undefined : view?.pose, inTurnWith?.pose, looks],
  );
  held.current = fitted;
  return fitted;
};

interface DotMarkProps {
  readonly dot: Dot;
  readonly isPicked: boolean;
  readonly isPlanted: boolean;
}

/** The place comes from the picture and the size from the style sheet, so the square of a finger is around it at every zoom. */
const DotMark = ({ dot: { part, x, y }, isPicked, isPlanted }: DotMarkProps): JSX.Element => (
  <g class="pull-dot" data-part={part} data-picked={isPicked} data-planted={isPlanted} transform={`translate(${x} ${y})`}>
    {isPlanted ? <rect class="pull-mark" /> : <circle class="pull-mark" />}
    <rect class="pull-area" />
  </g>
);

interface Move2dProps {
  /** As `Figure` below draws it. */
  readonly view: StyledView;
  readonly room: PlacedContent;
  readonly session: Session<'pose'>;
  readonly moving: Moving;
}

/** Those in front lie over the others, and the picked one over all. */
const inOrder = (dots: readonly Dot[], isPicked: (part: PartId) => boolean): readonly Dot[] =>
  dots.toSorted((one, other) => Number(isPicked(one.part)) - Number(isPicked(other.part)) || one.depth - other.depth);

/**
 * The dots over the figure, one for each part that can be pulled. Whoever cannot see or pull them has the list of the same parts
 * in the panel, so they are no buttons of their own.
 */
export const Move2d = ({ view, room, session, moving }: Move2dProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  useStillPage(place);
  const size = useShownSize(place);
  const picture = useMemo<PulledPicture | undefined>(() => size && { view, size, room }, [view.pose, JSON.stringify({ ...view, pose: undefined }), size, room]);
  const handlers = usePull({ picture, session, moving });
  const { picked, bothSides } = moving;
  const isPicked = (part: PartId): boolean => part === picked || (bothSides && picked !== undefined && part === twinOf(picked));
  return (
    <div ref={place} class="pull" aria-hidden="true">
      {picture && (
        <svg class="pull-dots" width={picture.size.width} height={picture.size.height} {...handlers}>
          {inOrder(dotsIn(picture), isPicked).map((dot) => (
            <DotMark key={dot.part} dot={dot} isPicked={isPicked(dot.part)} isPlanted={isPlanted(view.pose, dot.part)} />
          ))}
        </svg>
      )}
    </div>
  );
};
