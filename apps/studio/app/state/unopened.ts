import { FormatError, type Problem } from '@franzenzenhofer/asanakit-engine';

/**
 * Why a text is no document this app can open. `earlier` and `newer` are about the version of the format, `changed` about
 * poses of the library that the text only names, and `broken` is everything else.
 */
export type Unopened = 'earlier' | 'newer' | 'changed' | 'broken';

/** A document that says no number at all is not one of another version. */
const versionFault = (problem: Problem): Unopened | undefined => {
  if (problem.code !== 'wrong-version' || typeof problem.received !== 'number') return undefined;
  return problem.received > problem.allowed ? 'newer' : 'earlier';
};

const isAboutLibrary = ({ code }: Problem): boolean =>
  code === 'pose-changed' || code === 'base-changed' || code === 'unknown-pose' || code === 'unknown-base';

/** Takes whatever was thrown on the way to the document: a link that was cut off fails before there is a text. */
export const whyUnopened = (error: unknown): Unopened => {
  if (!(error instanceof FormatError)) return 'broken';
  const version = error.problems.map(versionFault).find((found) => found !== undefined);
  return version ?? (error.problems.some(isAboutLibrary) ? 'changed' : 'broken');
};

const WHAT_HAPPENED: Readonly<Record<Unopened, string>> = {
  earlier: 'was made with an earlier version of asanakit and cannot be opened here.',
  newer: 'was made with a newer version of asanakit than the one that is open.',
  changed: 'names poses of the library that have changed or are gone since it was made, so it would not show what was meant.',
  broken: 'cannot be read.',
};

/** The first sentence about anything that cannot be opened. Links, files and stored work differ only in what comes after it. */
export const whatHappened = (subject: string, why: Unopened): string => `${subject} ${WHAT_HAPPENED[why]}`;

const LINK_HELP: Readonly<Record<Unopened, string>> = {
  earlier: 'Ask the person who sent it for a new link.',
  newer: 'Close the app, then open the link again.',
  changed: 'Ask the person who sent it to download the sheet as YAML and send you that file: it has every pose in it.',
  broken: 'Perhaps a part of it was cut off: copy the whole link and open it again, or ask the person who sent it for a new one.',
};

export const linkMessage = (error: unknown): string => {
  const why = whyUnopened(error);
  return `${whatHappened('This link', why)} Nothing on this device was changed. ${LINK_HELP[why]}`;
};

/** Who writes files by hand has to know the place, so the first problem is told in the words of the engine. */
const fileHelp = (why: Unopened, { problems }: FormatError): string => {
  if (why === 'earlier') return 'Make the pose or sheet again here.';
  if (why === 'newer') return 'Close the app, open it again and retry.';
  return problems.slice(0, 1).map(({ message }) => `The first problem: ${message}`).join('');
};

/** For a file, or a text that was pasted: `subject` is what the person knows it by. */
export const fileMessage = (error: FormatError, subject: string): string => {
  const why = whyUnopened(error);
  return `${whatHappened(subject, why)} Nothing was changed. ${fileHelp(why, error)}`;
};
