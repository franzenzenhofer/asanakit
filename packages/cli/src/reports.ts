/** What `list`, `validate` and `lint` say, as text. Nothing here reads a file or prints. */
import {
  FormatError, type Issue, type LibraryListing, parseDocument, type PoseSpec, validatePose,
} from '@franzenzenhofer/asanakit-engine';

export interface Report {
  readonly text: string;
  /** Whether the command has to end with an error. */
  readonly failed: boolean;
}

export const listText = ({ poses, sequences }: LibraryListing): string =>
  [
    ...poses.map(({ id, name, sanskrit }) => `${id.padEnd(30)} ${name}${sanskrit === undefined ? '' : `  ${sanskrit}`}\n`),
    ...sequences.map(({ id, name, steps }) => `\nsequence: ${id} - ${name} (${steps} steps)\n`),
  ].join('');

/** Whether a text follows the format, whatever kind of document it is. A wrong one is told with all its problems. */
export const formatReport = (path: string, text: string): Report => {
  try {
    const { kind, id } = parseDocument(text, path);
    return { text: `ok    ${path}  (${kind} ${id})\n`, failed: false };
  } catch (error) {
    if (!(error instanceof FormatError)) throw error;
    return { text: `FAIL  ${error.message}\n`, failed: true };
  }
};

const linesFor = ({ id }: PoseSpec, issues: readonly Issue[]): string[] =>
  issues.length === 0
    ? [`ok    ${id}`]
    : issues.map(({ severity, message }) => `${severity === 'error' ? 'FAIL' : 'warn'}  ${id}: ${message}`);

/** Whether a real body can do the poses. A warning is said out loud and fails nothing: only an impossible body does. */
export const lintReport = (poses: readonly PoseSpec[]): Report => {
  const checked = poses.map((pose) => ({ pose, issues: validatePose(pose) }));
  const impossible = checked.filter(({ issues }) => issues.some(({ severity }) => severity === 'error')).length;
  const doubtful = checked.filter(({ issues }) => issues.length > 0).length - impossible;
  const sound = `${poses.length - impossible}/${poses.length} poses sound`;
  return {
    text: [
      ...checked.flatMap(({ pose, issues }) => linesFor(pose, issues)),
      '',
      doubtful > 0 ? `${sound} (${doubtful} with warnings)\n` : `${sound}\n`,
    ].join('\n'),
    failed: impossible > 0,
  };
};
