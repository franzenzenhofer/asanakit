/** When work that goes on is written down: as soon as the hands rest, and at once when the page is hidden. */

/** Work is stored when the hands have rested this long, in milliseconds. With the writing it is less than half a second. */
const REST = 300;

export interface Writing {
  /** Whether something is not written yet. */
  readonly isUnsaved: () => boolean;
  /** Whether the last try failed. Then only the next change, or somebody who asks for it, tries again. */
  readonly hasFailed: () => boolean;
  /** Writes what there is at this moment. */
  readonly write: () => Promise<void>;
  /** Called after the writing ends. */
  readonly onEnd: () => void;
}

export class Autosave {
  readonly #writing: Writing;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #running: Promise<void> | undefined;

  constructor(writing: Writing) {
    this.#writing = writing;
  }

  get isRunning(): boolean {
    return this.#running !== undefined;
  }

  /** To be called after every change: the rest begins again. */
  touch(): void {
    clearTimeout(this.#timer);
    this.#timer = this.#writing.isUnsaved() ? setTimeout(() => void this.now(), REST) : undefined;
  }

  /** There is never a second write beside the one that runs. Whoever asks meanwhile waits for that one. */
  now(): Promise<void> {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (this.#writing.isUnsaved()) this.#running ??= this.#writeAll();
    return this.#running ?? Promise.resolve();
  }

  /** Ends when everything is written, or when that failed. */
  async untilDone(): Promise<void> {
    do await this.now(); while (this.#writing.isUnsaved() && !this.#writing.hasFailed());
  }

  /** A phone may end a hidden page without another word, so hiding is the last moment that is sure to come. */
  watchPage(signal: AbortSignal): void {
    const store = (): void => void this.now();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store(); }, { signal });
    window.addEventListener('pagehide', store, { signal });
    window.addEventListener('beforeunload', (event) => { if (this.#writing.isUnsaved() && this.#writing.hasFailed()) event.preventDefault(); }, { signal });
  }

  /** Goes on until the present state is written, but leaves work that is still moving to its own rest. */
  async #writeAll(): Promise<void> {
    const { write, isUnsaved, hasFailed, onEnd } = this.#writing;
    try {
      do await write(); while (isUnsaved() && !hasFailed() && this.#timer === undefined);
    } finally {
      this.#running = undefined;
      onEnd();
    }
  }
}
