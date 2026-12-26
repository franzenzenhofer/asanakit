import { signal, type ReadonlySignal } from '@preact/signals';

/** What somebody types into a search field. */
export interface LateQuery {
  /** What stands in the field. */
  readonly typed: ReadonlySignal<string>;
  /** What the results are for: the same, a moment later. */
  readonly asked: ReadonlySignal<string>;
  readonly ask: (text: string) => void;
}

/**
 * The letter appears in the field first, and the results are looked for after that. Who types faster than a phone can
 * search gets only the results of the last letter.
 */
export const createQuery = (): LateQuery => {
  const typed = signal('');
  const asked = signal('');
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ask = (text: string): void => {
    typed.value = text;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    // The frame draws the letter, and what waits behind it runs when that is done.
    frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        asked.value = text;
      });
    });
  };
  return { typed, asked, ask };
};
