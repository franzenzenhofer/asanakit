import type { Dispatch, StateUpdater } from 'preact/hooks';
import { useMemo, useState } from 'preact/hooks';
import type { Look } from '../../engine/angles.js';
import type { FigureView } from '../../engine/render.js';
import { showsMuscles } from '../../store/shown-muscles.js';
import { NO_VIEWS, onSide, seenView, type Views } from './views.js';

export interface Viewing {
  readonly views: Views;
  readonly setViews: Dispatch<StateUpdater<Views>>;
  readonly setLook: (change: (look: Look) => Look) => void;
  /** The asana on its side, without the angle. */
  readonly sided: FigureView | undefined;
  /** What is on the screen. */
  readonly seen: FigureView | undefined;
}

/** The page has them, because Download makes pictures of the same. */
export const useViews = (view: FigureView | undefined): Viewing => {
  const [views, setViews] = useState(NO_VIEWS);
  const { isOtherSide, look } = views;
  const { value: muscles } = showsMuscles;
  const sided = useMemo(() => view && onSide(view, { isOtherSide }), [view, isOtherSide]);
  const seen = useMemo(() => sided && seenView(sided, look, { muscles }), [sided, look, muscles]);
  return { views, setViews, setLook: (change) => setViews((now) => ({ ...now, look: change(now.look) })), sided, seen };
};
