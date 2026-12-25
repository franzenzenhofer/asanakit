/**
 * The steps of an editor, for undo and redo. One gesture is one step, however many events it has: a gesture that goes on
 * remembers only the document it began with. Pure data, so a step costs nothing but the parts of the document that changed.
 */
export interface History<Document> {
  /** What an undo leads back to, oldest first. */
  readonly past: readonly Document[];
  readonly present: Document;
  /** What a redo leads to, next one first. */
  readonly future: readonly Document[];
  /** While a gesture goes on: the document it began with. */
  readonly gesture?: Document;
}

export const startHistory = <Document>(present: Document): History<Document> => ({ past: [], present, future: [] });

/** Content decides and not the object: a button that has reached the end of a joint gives a new object that says the same. */
const isSame = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

const step = <Document>({ past, present }: History<Document>, next: Document): History<Document> =>
  ({ past: [...past, present], present: next, future: [] });

/** Outside of a gesture every change is a step. Inside of one nothing is compared, because it has to be fast. */
export const changed = <Document>(history: History<Document>, next: Document): History<Document> => {
  if (history.gesture !== undefined) return { ...history, present: next };
  return isSame(history.present, next) ? history : step(history, next);
};

export const endGesture = <Document>(history: History<Document>): History<Document> => {
  const { gesture, ...rest } = history;
  if (gesture === undefined) return history;
  const before = { ...rest, present: gesture };
  return isSame(gesture, history.present) ? before : step(before, history.present);
};

/** A gesture whose end was never told, such as of a finger that left the screen, ends here. */
export const beginGesture = <Document>(history: History<Document>): History<Document> => {
  const ended = endGesture(history);
  return { ...ended, gesture: ended.present };
};

export const undo = <Document>(history: History<Document>): History<Document> => {
  const { past, present, future } = endGesture(history);
  const before = past.at(-1);
  return before === undefined ? { past, present, future } : { past: past.slice(0, -1), present: before, future: [present, ...future] };
};

export const redo = <Document>(history: History<Document>): History<Document> => {
  const { past, present, future } = endGesture(history);
  const [next, ...later] = future;
  return next === undefined ? { past, present, future } : { past: [...past, present], present: next, future: later };
};

/** The same steps of another document, for a copy that takes the place of what was edited until now. */
export const mapHistory = <Document>(history: History<Document>, change: (document: Document) => Document): History<Document> => ({
  past: history.past.map(change),
  present: change(history.present),
  future: history.future.map(change),
  ...(history.gesture === undefined ? {} : { gesture: change(history.gesture) }),
});
