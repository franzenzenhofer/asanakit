/** What a worker of the engine is asked to do, one question after the other, so that the page stays free for the hands. */

interface Listener<Question, Answer> {
  readonly onAnswer: (answer: Answer, question: Question) => void;
  /** The worker could not be loaded or has failed, and it answers no more. */
  readonly onFailure: () => void;
}

export interface Asking<Question> {
  readonly ask: (question: Question) => void;
  readonly end: () => void;
}

/** While one question is worked on only the newest of those that come is kept, so the answers are never far behind the hands. */
export const askNewest = <Question, Answer>(worker: Worker, { onAnswer, onFailure }: Listener<Question, Answer>): Asking<Question> => {
  let asked: { readonly question: Question } | undefined;
  let newest: { readonly question: Question } | undefined;
  const send = (): void => {
    if (asked !== undefined || newest === undefined) return;
    asked = newest;
    newest = undefined;
    worker.postMessage(asked.question);
  };
  worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
    const answered = asked;
    asked = undefined;
    if (answered !== undefined) onAnswer(data, answered.question);
    send();
  });
  worker.addEventListener('error', () => {
    worker.terminate();
    onFailure();
  });
  return {
    ask: (question): void => {
      newest = { question };
      send();
    },
    end: () => worker.terminate(),
  };
};
