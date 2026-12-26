import type { JSX, RefObject } from 'preact';
import type { Dot } from '../../engine/dots.js';
import { isPlanted, twinOf, type PartId } from '../../engine/drag.js';
import type { Size, StyledView } from '../../engine/render.js';
import { usePull, useStillPage, type PullProps } from './use-pull.js';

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

/** Those in front lie over the others, and the picked one over all. */
const inOrder = (dots: readonly Dot[], isPicked: (part: PartId) => boolean): readonly Dot[] =>
  dots.toSorted((one, other) => Number(isPicked(one.part)) - Number(isPicked(other.part)) || one.depth - other.depth);

interface PullDotsProps extends PullProps {
  /** Lies over the figure and is as large. */
  readonly place: RefObject<HTMLDivElement>;
  readonly size: Size | undefined;
  readonly pose: StyledView['pose'];
}

/**
 * The dots over the figure, one for each part that can be pulled. Whoever cannot see or pull them has the list of the same parts
 * in the panel, so they are no buttons of their own.
 */
export const PullDots = ({ place, size, pose, ...pull }: PullDotsProps): JSX.Element => {
  useStillPage(place);
  const handlers = usePull(pull);
  const { view, moving: { picked, bothSides } } = pull;
  const isPicked = (part: PartId): boolean => part === picked || (bothSides && picked !== undefined && part === twinOf(picked));
  return (
    <div ref={place} class="pull" aria-hidden="true">
      {size && view && (
        <svg class="pull-dots" width={size.width} height={size.height} {...handlers}>
          {inOrder(view.dots, isPicked).map((dot) => (
            <DotMark key={dot.part} dot={dot} isPicked={isPicked(dot.part)} isPlanted={isPlanted(pose, dot.part)} />
          ))}
        </svg>
      )}
    </div>
  );
};
