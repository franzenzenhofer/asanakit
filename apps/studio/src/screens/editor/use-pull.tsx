import type { JSX, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { dotAt, type PulledView } from '../../engine/dots.js';
import type { StyledView } from '../../engine/render.js';
import type { Session } from '../../store/session.js';
import { inPicture, Pull, type Place } from './pull.js';
import type { Moving } from './use-moving.js';

export interface PullProps {
  /** Undefined until the picture has a size. */
  readonly view: PulledView | undefined;
  readonly seenFrom: StyledView['camera'];
  readonly session: Session<'pose'>;
  readonly moving: Moving;
}

const placeOf = ({ clientX, clientY }: MouseEvent): Place => ({ x: clientX, y: clientY });

/** What a finger that goes down on the dots takes hold of. */
const pullFrom = (svg: SVGSVGElement, finger: Place, { view, session, moving }: PullProps): Pull | undefined => {
  if (view === undefined) return undefined;
  const dot = dotAt(view.dots, inPicture(svg, finger), moving.picked);
  if (dot === undefined) return undefined;
  moving.pick(dot.part);
  return new Pull({ svg, view, dot, finger, session, moving });
};

type End = 'finish' | 'cancel' | 'leave';

interface Held {
  readonly pointer: number;
  readonly pull: Pull;
}

/** Escape takes a pull back. Another angle, another asana or another tab ends it, and what is pulled so far stays. */
const useOtherEnds = (end: (how: End) => void, { session, seenFrom }: PullProps): void => {
  useEffect(() => (): void => end('leave'), [session, JSON.stringify(seenFrom)]);
  useEffect(() => {
    const cancel = ({ key }: KeyboardEvent): void => { if (key === 'Escape') end('cancel'); };
    addEventListener('keydown', cancel);
    return (): void => removeEventListener('keydown', cancel);
  }, []);
};

const keepStill = (event: TouchEvent): void => {
  if (event.cancelable) event.preventDefault();
};

/**
 * The page does not scroll with a finger that went down on a dot in this element. Without this the browser takes the finger for
 * itself after a few pixels. Preact would leave the listener out where the browser says that it knows no touch.
 */
export const useStillPage = (dots: RefObject<HTMLElement>): void => {
  useEffect(() => {
    const element = dots.current;
    element?.addEventListener('touchstart', keepStill, { passive: false });
    return (): void => element?.removeEventListener('touchstart', keepStill);
  }, [dots]);
};

/** Takes the finger, the pen or the mouse from the dots of the figure. The first one pulls, and a second one beside it does nothing. */
export const usePull = (props: PullProps): JSX.HTMLAttributes<SVGSVGElement> => {
  const held = useRef<Held>();
  const end = (how: End): void => {
    const pull = held.current?.pull;
    held.current = undefined;
    pull?.[how]();
  };
  useOtherEnds(end, props);
  const follow = (event: PointerEvent): void => {
    if (event.pointerId === held.current?.pointer) held.current.pull.follow(placeOf(event));
  };
  const endFor = (how: End) => ({ pointerId }: PointerEvent): void => {
    if (pointerId === held.current?.pointer) end(how);
  };
  const start = (event: JSX.TargetedPointerEvent<SVGSVGElement>): void => {
    if (event.button !== 0 || held.current !== undefined) return;
    const pull = pullFrom(event.currentTarget, placeOf(event), props);
    if (pull === undefined) return;
    // Then every event of this finger comes here, also from outside of the window.
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { pointer: event.pointerId, pull };
  };
  return {
    onPointerDown: start,
    onPointerMove: follow,
    onPointerUp: (event): void => { follow(event); endFor('finish')(event); },
    onPointerCancel: endFor('cancel'),
    // After the two above there is nothing left to end. Else the browser took the finger away without a word.
    onLostPointerCapture: endFor('finish'),
  };
};
