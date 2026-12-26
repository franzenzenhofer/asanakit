import { askNewest, type Asking } from './ask-newest.js';
import type { BodyAnswer, BodyQuestion } from './body-check.js';

interface Listener {
  readonly onAnswer: (answer: BodyAnswer, question: BodyQuestion) => void;
  readonly onFailure: () => void;
}

export type LiveBody = Asking<BodyQuestion>;

/** Checks one state of a body after the other. */
export const startLiveBody = (listener: Listener): LiveBody =>
  askNewest<BodyQuestion, BodyAnswer>(new Worker(new URL('./body-worker.ts', import.meta.url), { type: 'module' }), listener);
