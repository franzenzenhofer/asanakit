import type { RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Size } from '../engine/render.js';
import { NEAR, shownSize, type PlaceOnScreen } from './shown-size.js';

type Listener = (place: PlaceOnScreen) => void;

interface Watch {
  readonly listeners: WeakMap<Element, Listener>;
  readonly nearness: IntersectionObserver;
  readonly sizes: ResizeObserver;
}

const startWatch = (): Watch => {
  const listeners = new WeakMap<Element, Listener>();
  const sizes = new ResizeObserver((entries) => {
    for (const { target, contentRect: { width, height } } of entries) listeners.get(target)?.({ isNear: true, width, height });
  });
  const nearness = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting: isNear, boundingClientRect: { width, height } } of entries) {
      // Only a place near the screen has a size that matters.
      if (isNear) sizes.observe(target);
      else sizes.unobserve(target);
      listeners.get(target)?.({ isNear, width, height });
    }
  }, { rootMargin: NEAR });
  return { listeners, nearness, sizes };
};

let watch: Watch | undefined;

/** One watch for all figures of the page, so that a hundred places are told in one go. */
const watchPlace = (element: Element, listener: Listener): (() => void) => {
  const { listeners, nearness, sizes } = (watch ??= startWatch());
  listeners.set(element, listener);
  nearness.observe(element);
  return () => {
    nearness.unobserve(element);
    sizes.unobserve(element);
  };
};

/** The size of this element while it is on the screen or near it, otherwise undefined. */
export const useShownSize = (place: RefObject<Element>): Size | undefined => {
  const [size, setSize] = useState<Size>();
  useEffect(() => {
    if (place.current === null) return undefined;
    return watchPlace(place.current, (now) => setSize((before) => shownSize(before, now)));
  }, [place]);
  return size;
};
