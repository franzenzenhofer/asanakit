/** As long as a phone may be busy without a finger feeling it, in milliseconds. */
const PORTION = 10;

/** A message and no timer, because a tab in the background gets only one timer a second. */
const pause = (): Promise<void> => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (): void => {
    port1.close();
    resolve();
  };
  port2.postMessage(undefined);
});

/** Does the same for every item, and lets the page answer to the hand in between. */
export const inPortions = async <Item, Made>(items: readonly Item[], make: (item: Item) => Made): Promise<readonly Made[]> => {
  const made: Made[] = [];
  let began = performance.now();
  for (const item of items) {
    if (performance.now() - began > PORTION) {
      await pause();
      began = performance.now();
    }
    made.push(make(item));
  }
  return made;
};
