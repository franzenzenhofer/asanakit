/** Waits until the screen shows the last change. What holds up the page for a while must be said before it starts. */
export const painted = (): Promise<unknown> => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
