/** Lists on the page while some of their rows are dragged. It marks rows and scrolls, and the style sheet knows how the marks look. */
import { dropAt, scrollSpeed, type RowList, type RowPlace, type Span } from './reorder.js';

/** Every element with `data-reorder` is a list, and the place itself can be the only one. */
const listsIn = (place: Element): readonly Element[] => [place, ...place.querySelectorAll('*')].filter((one) => one.matches('[data-reorder]'));

const rowsIn = (list: Element): readonly Element[] => [...list.querySelectorAll('.object-row')];

/** The ones that are not dragged. */
const restIn = (list: Element): readonly Element[] => rowsIn(list).filter((row) => !row.hasAttribute('data-lifted'));

export const placeOf = (place: Element, row: Element): RowPlace => {
  const all = listsIn(place).map(rowsIn);
  const list = all.findIndex((rows) => rows.includes(row));
  return { list, index: (all[list] ?? []).indexOf(row) };
};

export const liftRows = (place: Element, rows: readonly RowPlace[]): void => {
  const all = listsIn(place).map(rowsIn);
  for (const { list, index } of rows) all[list]?.[index]?.setAttribute('data-lifted', '');
};

const unmark = (place: Element, name: 'data-lifted' | 'data-drop'): void => {
  for (const one of [place, ...place.querySelectorAll(`[${name}]`)]) one.removeAttribute(name);
};

export const letGo = (place: Element): void => {
  unmark(place, 'data-lifted');
  unmark(place, 'data-drop');
};

const layoutOf = (place: Element): readonly RowList[] =>
  listsIn(place).map((list) => ({ top: list.getBoundingClientRect().top, rows: restIn(list).map((row) => row.getBoundingClientRect()) }));

/** Read from the page each time, because a message can move it under the finger. */
export const dropOn = (place: Element, y: number): RowPlace | undefined => dropAt(layoutOf(place), y);

/** Draws a line where the rows would go: after a row, before the first one, or at the end of a list without rows. */
export const showDrop = (place: Element, y: number): void => {
  unmark(place, 'data-drop');
  const drop = dropOn(place, y);
  const list = drop && listsIn(place)[drop.list];
  if (drop === undefined || list === undefined) return;
  const [first] = rowsIn(list);
  if (drop.index > 0) restIn(list)[drop.index - 1]?.setAttribute('data-drop', 'after');
  else if (first === undefined) list.setAttribute('data-drop', 'after');
  else first.setAttribute('data-drop', 'before');
};

/** The nearest pane that scrolls by itself, or else the page. */
const scrollerOf = (place: Element): Element => {
  for (let one = place.parentElement; one !== null && one !== document.body; one = one.parentElement) {
    if (['auto', 'scroll'].includes(getComputedStyle(one).overflowY)) return one;
  }
  return document.documentElement;
};

interface Scrolling {
  readonly y: number;
  /** In milliseconds since the last picture. */
  readonly time: number;
  /** What lies over the end of the list, such as a bar. */
  readonly cover: Element | null | undefined;
}

export const scrollUnder = (place: Element, { y, time, cover }: Scrolling): void => {
  const scroller = scrollerOf(place);
  const { top, bottom } = scroller.getBoundingClientRect();
  const seen: Span = { top: Math.max(0, top), bottom: Math.min(innerHeight, bottom, cover?.getBoundingClientRect().top ?? innerHeight) };
  scroller.scrollBy({ top: scrollSpeed(y, seen) * time, behavior: 'instant' });
};
