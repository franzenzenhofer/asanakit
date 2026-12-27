import type { DocumentKind } from '../engine/documents.js';

/** Where somebody finds a piece of work: the id that its page has in the address, and for an asana inside a sheet its id there. */
export interface WorkAddress {
  readonly kind: DocumentKind;
  readonly id: string;
  readonly asana?: string;
}

/** What somebody typed for an asana and what is none yet, so no session has it and the store cannot take it. */
export interface UnfinishedText {
  readonly text: string;
  /** The text of the asana when this was typed. */
  readonly beside: string;
  /** Of the asana. A copy that nobody has stored gets another id with every visit. */
  readonly id: string;
  readonly name: string;
}

export interface Unfinished {
  readonly at: WorkAddress;
  readonly draft: UnfinishedText;
}

/**
 * They last as long as the page is loaded, also when their editor was left, and nothing else has them. So no reload and no closed
 * window takes one away without a question.
 */
const texts = new Map<string, Unfinished>();

const keyOf = ({ kind, id, asana = '' }: WorkAddress): string => [kind, id, asana].join(' ');

export const unfinishedAt = (at: WorkAddress): UnfinishedText | undefined => texts.get(keyOf(at))?.draft;

/** Any one of them, for whoever wants to end the page. */
export const someUnfinished = (): Unfinished | undefined => [...texts.values()][0];

export const keepUnfinished = (at: WorkAddress, draft: UnfinishedText): void => void texts.set(keyOf(at), { at, draft });

/** The text is an asana now, or it was given up. */
export const dropUnfinished = (at: WorkAddress): void => void texts.delete(keyOf(at));

/** The work has another address from now on, and its text goes along. */
export const moveUnfinished = (from: WorkAddress, to: WorkAddress): void => {
  const draft = unfinishedAt(from);
  if (draft === undefined) return;
  dropUnfinished(from);
  keepUnfinished(to, draft);
};
