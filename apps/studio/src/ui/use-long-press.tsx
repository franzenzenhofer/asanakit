import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/** So long a finger has to rest, in milliseconds. */
const LONG = 500;

/** A finger is never quite still. From so far on, in pixels, it moves. */
const STILL = 10;

interface Press {
  readonly x: number;
  readonly y: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

type Handlers = Pick<JSX.HTMLAttributes<HTMLAnchorElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onContextMenu'>;

/** The finger is still down. What the browser makes of lifting it must not follow the link or press what has appeared below it. */
const swallowTap = (): void => {
  const next = new AbortController();
  const options = { capture: true, signal: next.signal };
  window.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    next.abort();
  }, options);
  for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, () => next.abort(), options);
};

/** A finger or a pen that rests on a link. A mouse has the other button for the menu of the browser, and keeps it. */
export const useLongPress = (onLongPress: () => void): Handlers => {
  const press = useRef<Press>();

  const end = (): void => {
    clearTimeout(press.current?.timer);
    press.current = undefined;
  };
  useEffect(() => end, []);

  const hold = (link: HTMLAnchorElement): void => {
    end();
    swallowTap();
    // A dialog gives the focus back to what had it.
    link.focus({ preventScroll: true });
    onLongPress();
  };

  return {
    onPointerDown: ({ currentTarget, pointerType, isPrimary, clientX: x, clientY: y }): void => {
      end();
      if (pointerType !== 'mouse' && isPrimary) press.current = { x, y, timer: setTimeout(() => hold(currentTarget), LONG) };
    },
    onPointerMove: ({ clientX, clientY }): void => {
      if (press.current !== undefined && Math.hypot(clientX - press.current.x, clientY - press.current.y) > STILL) end();
    },
    onPointerUp: end,
    onPointerCancel: end,
    // Some browsers call a long press this, and may do so before the time is over.
    onContextMenu: (event): void => {
      if (press.current === undefined) return;
      event.preventDefault();
      hold(event.currentTarget);
    },
  };
};
