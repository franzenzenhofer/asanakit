/** One picture for all checks of it: several tests of a file ask about the same asana from the same side, and it is drawn and read for the first of them. */

/**
 * The same function, which works once for each asana and each further input. What it has worked out goes when the asana goes, and a test
 * file looks at a few asanas at a time only, so this does not fill the memory.
 */
export const once = <Asana extends object, Input extends readonly unknown[], Result>(
  work: (asana: Asana, ...input: Input) => Result,
): ((asana: Asana, ...input: Input) => Result) => {
  const known = new WeakMap<Asana, Map<string, Result>>();
  return (asana, ...input) => {
    const own = known.get(asana) ?? new Map<string, Result>();
    known.set(asana, own);
    const key = JSON.stringify(input);
    const found = own.get(key);
    if (found !== undefined) return found;
    const result = work(asana, ...input);
    own.set(key, result);
    return result;
  };
};
