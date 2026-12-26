import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { drawnView } from '../../engine/dots.js';
import type { PlacedContent } from '../../engine/frame.js';
import { roomToPull, type StyledView } from '../../engine/render.js';
import type { Session } from '../../store/session.js';
import { useShownSize } from '../../ui/use-shown-size.js';
import { PullDots } from './pull-dots.js';
import type { Moving } from './use-moving.js';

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

interface Move2dProps {
  /** As `Figure` below draws it. */
  readonly view: StyledView;
  readonly room: PlacedContent;
  readonly session: Session<'pose'>;
  readonly moving: Moving;
}

/** The dots over the drawing. */
export const Move2d = ({ view, room, session, moving }: Move2dProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  const size = useShownSize(place);
  const seen = useMemo(() => size && drawnView({ view, size, room }), [view.pose, JSON.stringify({ ...view, pose: undefined }), size, room]);
  return <PullDots place={place} size={size} view={seen} seenFrom={view.camera} pose={view.pose} session={session} moving={moving} />;
};
