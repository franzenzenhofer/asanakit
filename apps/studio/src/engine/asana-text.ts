/** An asana as the text that a file has, for whoever writes it by hand in the tab Precise. */
import { FormatError, parseAuthoredPose, placesIn, serializePose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

/** Always whole, also of a variation: what differs from the original is worked out when it is stored. */
export const asanaText = (asana: PoseSpecInput): string => serializePose(asana);

export interface TextProblem {
  /** Counted from 1. A text can also be wrong as a whole. */
  readonly line: number | undefined;
  /** Where in the asana, on which line, and what is wrong there. */
  readonly words: string;
}

export type TextReading = { readonly asana: PoseSpecInput } | { readonly problems: readonly TextProblem[] };

const otherId = (text: string, id: string): TextProblem => {
  const { line } = placesIn(text)(['id']);
  return { line, words: `id (line ${line}): an asana keeps its id for ever, so this must be "${id}"` };
};

/** The same text for the same asana under another id. A text that says something else there stays as it is. */
export const withOtherId = (text: string, from: string, to: string): string => text.replace(new RegExp(`^id: ${from}$`, 'm'), `id: ${to}`);

/** The asana with this id that the text says, or everything that is wrong with the text. */
export const readAsanaText = (text: string, id: string): TextReading => {
  try {
    const asana = parseAuthoredPose(text);
    return asana.id === id ? { asana } : { problems: [otherId(text, id)] };
  } catch (error) {
    if (error instanceof FormatError) return { problems: error.problems.map(({ line, message }) => ({ line, words: message })) };
    throw error;
  }
};
