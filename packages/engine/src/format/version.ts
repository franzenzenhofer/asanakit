/** The one version of the file format. There is no reader for another one. */
export const FORMAT_VERSION = 3;

/** What to say about a value of `asanakit` that is not our version. */
export const versionProblem = (found: unknown, what: string): string => {
  const reads = `this asanakit reads format ${FORMAT_VERSION}`;
  if (found === undefined || found === null) return `this ${what} does not say which format it is; ${reads}`;
  // JSON has no word for NaN.
  return `this ${what} is format ${typeof found === 'number' ? String(found) : JSON.stringify(found)}, ${reads}`;
};
