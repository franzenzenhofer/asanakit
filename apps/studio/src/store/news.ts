/**
 * Says that something in the store has changed, in every tab of this browser. Not what: whoever shows something reads it
 * again, so a tab never shows what it was told instead of what is stored.
 */
const listeners = new Set<() => void>();

/** Reaches the other tabs, and never the one that speaks. */
const channel = new BroadcastChannel('asanakit-studio');

const pass = (): void => {
  for (const listener of listeners) listener();
};

channel.addEventListener('message', pass);

export const tellNews = (): void => {
  channel.postMessage('changed');
  pass();
};

/** Calls the listener after every change, whichever tab made it. The function it gives back ends that. */
export const onNews = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
