/**
 * Lets the worker of a test answer the test runner. A test over the whole library that never pauses blocks it, and on a
 * loaded machine with coverage the runner gives up after a minute.
 */
export const breathe = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** The items for which something is true, looked at one after the other with a pause after each. */
export const foundIn = async <Item>(items: Iterable<Item>, isWanted: (item: Item) => boolean): Promise<Item[]> => {
  const found: Item[] = [];
  for (const item of items) {
    if (isWanted(item)) found.push(item);
    await breathe();
  }
  return found;
};
