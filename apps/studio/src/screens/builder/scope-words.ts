/** Sentences about what a change of an asana inside a sheet touches. */

/** The numbers of steps, as they are printed: "step 2", "steps 2, 8 and 14". */
const stepsWords = (numbers: readonly number[]): string => {
  const inOrder = [...numbers].sort((one, other) => one - other);
  const last = inOrder.pop();
  return inOrder.length === 0 ? `step ${last}` : `steps ${inOrder.join(', ')} and ${last}`;
};

interface Touched {
  /** The numbers of the steps that show the changed asana. */
  readonly numbers: readonly number[];
  /** Whether it was made from an asana of My work. */
  readonly isKept: boolean;
}

export const scopeWords = ({ numbers, isKept }: Touched): string =>
  `Only in this sheet, at ${stepsWords(numbers)}.${isKept ? ' The asana in My work stays as it is.' : ''}`;

export const alsoWords = (numbers: readonly number[]): string => `Also at ${stepsWords(numbers)}`;

export const inSheetWords = (sheet: string, numbers: readonly number[]): string => `In '${sheet}', ${stepsWords(numbers)}`;

export const onlyHereWords = (name: string, numbers: readonly number[]): string =>
  `'${name}' is only in this sheet, at ${stepsWords(numbers)}. You do not find it in My work, and no other sheet has it.`;

export const keptWords = (name: string): string => `'${name}' is in My work now. This sheet has not changed.`;
