import type { JSX, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { dropOn, letGo, liftRows, placeOf, scrollUnder, showDrop } from './reorder-page.js';
import type { RowPlace } from './reorder.js';

/** A finger is never quite still. From so far on, in pixels, it drags. */
const STILL = 4;

interface ReorderProps {
  /** The element around all lists, or the only list. Each list has `data-reorder`. */
  readonly place: RefObject<HTMLElement>;
  /** What the rows are made from. When it is another one during a drag, the places mean other rows, and nothing is dropped. */
  readonly source: () => unknown;
  /** The rows go to `to`: that is the place the first of them has afterwards. */
  readonly onDrop: (rows: readonly RowPlace[], to: RowPlace) => void;
  /** Rows that are selected go along with any one of them. */
  readonly picked?: readonly RowPlace[] | undefined;
  readonly onLift?: () => void;
  /** What lies over the end of the list, such as a bar. There the list begins to scroll. */
  readonly cover?: () => Element | null | undefined;
}

/** For the element at `place`. It has the pointer during a drag, because the rows can be drawn anew. */
export type Reorder = Required<Pick<JSX.HTMLAttributes<HTMLElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'>>;

interface Drag {
  readonly pointer: number;
  readonly row: HTMLElement;
  /** Where the finger came down. */
  readonly from: number;
  readonly source: unknown;
  y: number;
  /** All that are dragged. Undefined as long as the finger has only tapped. */
  rows?: readonly RowPlace[];
}

const dragFrom = (event: JSX.TargetedPointerEvent<HTMLElement>, source: unknown): Drag | undefined => {
  const { target, pointerId: pointer, clientY: y, isPrimary, button } = event;
  const row = target instanceof Element ? target.closest('.grip')?.closest<HTMLElement>('.object-row') : undefined;
  if (row === null || row === undefined || !isPrimary || button !== 0) return undefined;
  return { pointer, row, from: y, y, source };
};

interface Lifting {
  /** The drag that goes on. */
  readonly now: { current: Drag | undefined };
  readonly lift: (drag: Drag, element: HTMLElement) => void;
  readonly end: () => void;
  /** Whether something else has changed the rows meanwhile. */
  readonly isStale: (drag: Drag) => boolean;
}

/** Marks the rows that are dragged, and shows where they would go, until the end. */
const useLifting = ({ place, source, picked, onLift, cover }: Omit<ReorderProps, 'onDrop'>): Lifting => {
  const now = useRef<Drag>();
  const isStale = (drag: Drag): boolean => drag.source !== source();
  const end = (): void => {
    now.current = undefined;
    if (place.current !== null) letGo(place.current);
  };

  /** Before each picture, also while the finger is still: the list goes on under it. */
  const follow = (drag: Drag, last: number) => (time: number): void => {
    if (now.current !== drag || place.current === null) return;
    if (isStale(drag)) return end();
    scrollUnder(place.current, { y: drag.y, time: time - last, cover: cover?.() });
    showDrop(place.current, drag.y);
    requestAnimationFrame(follow(drag, time));
  };

  const lift = (drag: Drag, element: HTMLElement): void => {
    const own = placeOf(element, drag.row);
    drag.rows = picked?.some(({ list, index }) => list === own.list && index === own.index) === true ? picked : [own];
    liftRows(element, drag.rows);
    onLift?.();
    requestAnimationFrame(follow(drag, performance.now()));
  };
  return { now, lift, end, isStale };
};

/** Escape ends a drag without a drop, and so does leaving the page. */
const useEnd = (end: () => void): void => useEffect(() => {
  const onPage = new AbortController();
  window.addEventListener('keydown', ({ key }) => { if (key === 'Escape') end(); }, { signal: onPage.signal });
  return (): void => {
    onPage.abort();
    end();
  };
}, []);

/**
 * Rows that are dragged by their `<Grip>`, with a finger, a pen or a mouse, through one list or through several below each other.
 * A row stays where it is until it is dropped, and a line shows where that would be. Every row is an `<ObjectRow>`. A list that
 * uses this has buttons that move a row, too.
 */
export const useReorder = ({ onDrop, ...props }: ReorderProps): Reorder => {
  const { now, lift, end, isStale } = useLifting(props);
  useEnd(end);

  return {
    onPointerDown: (event): void => {
      const drag = now.current ?? dragFrom(event, props.source());
      if (drag === undefined || drag === now.current) return;
      now.current = drag;
      event.currentTarget.setPointerCapture(drag.pointer);
    },
    onPointerMove: ({ currentTarget, pointerId, clientY }): void => {
      const drag = now.current;
      if (drag?.pointer !== pointerId) return;
      drag.y = clientY;
      if (drag.rows === undefined && Math.abs(clientY - drag.from) > STILL) lift(drag, currentTarget);
    },
    onPointerUp: ({ currentTarget, pointerId, clientY }): void => {
      const drag = now.current;
      if (drag?.pointer !== pointerId) return;
      const drop = drag.rows === undefined || isStale(drag) ? undefined : dropOn(currentTarget, clientY);
      end();
      if (drag.rows !== undefined && drop !== undefined) onDrop(drag.rows, drop);
    },
    onPointerCancel: ({ pointerId }): void => { if (now.current?.pointer === pointerId) end(); },
  };
};
