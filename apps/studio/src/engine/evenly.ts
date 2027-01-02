/** How many figures stand for a whole sheet, on its card. */
export const MOST_FIGURES = 4;

/** As many of them, from all over the list: the middle of each of as many equal parts. A shorter list comes whole. */
export const evenly = <Item>(items: readonly Item[], count: number): readonly Item[] => {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, index) => items[Math.floor(((index + 0.5) / count) * items.length)] as Item);
};
