/** Where a key leads in a row of `count` choices, or undefined when the key is none of the row's. The ends are joined. */
export const nextInStrip = (key: string, current: number, count: number): number | undefined => {
  switch (key) {
    case 'ArrowRight':
      return (current + 1) % count;
    case 'ArrowLeft':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
};

interface Span {
  readonly start: number;
  readonly width: number;
}

/** The scroll position at which the item is in view, as near to the present one as possible. */
export const scrollToShow = (view: Span, item: Span): number => {
  if (item.start < view.start || item.width > view.width) return item.start;
  return Math.max(view.start, item.start + item.width - view.width);
};
