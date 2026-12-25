/** What `list`, `validate` and `lint` say, as text. Nothing here reads a file or prints. */
import {
  type Bundle, counterposeProblems, FormatError, type Issue, type LibraryListing, type PoseFinder, poseFinder, type PoseShelf,
  type PoseSpec, readBundle, validatePose,
} from '@franzenzenhofer/asanakit-engine';

export interface Report {
  readonly text: string;
  /** Whether the command has to end with an error. */
  readonly failed: boolean;
}

export const listText = ({ poses, sheets }: LibraryListing): string =>
  [
    ...poses.map(({ id, name, sanskrit }) => `${id.padEnd(30)} ${name}${sanskrit === undefined ? '' : `  ${sanskrit}`}\n`),
    ...sheets.map(({ id, name, steps }) => `\nsheet: ${id} - ${name} (${steps} steps)\n`),
  ].join('');

/** One document by its kind and id, and of several how many there are, those that only came along included. */
const contentsText = ({ header, documents, carried }: Bundle): string => {
  const names = [...(header === undefined ? [] : [header]), ...documents].map((document) => (document.kind === 'backup' ? 'backup' : `${document.kind} ${document.id}`));
  const count = documents.length + carried.size;
  if (header === undefined) return count === 1 ? names.join() : `${count} documents`;
  return `${names[0]} with ${count} ${count === 1 ? 'document' : 'documents'}`;
};

/** Whether a text follows the format, with one document of any kind or several. A wrong one is told with all its problems. */
export const formatReport = async (path: string, text: string): Promise<Report> => {
  const bundle = await readBundle(text);
  return bundle.problems.length === 0
    ? { text: `ok    ${path}  (${contentsText(bundle)})\n`, failed: false }
    : { text: `FAIL  ${new FormatError(path, bundle.problems).message}\n`, failed: true };
};

type LintLine = Pick<Issue, 'severity' | 'message'>;

const isFalseClaim = ({ code }: Issue): boolean => code === 'expect-false' || code === 'expect-order';

/** Of a pose on the list `poses/known-wrong.json`: a false claim is a warning, and without one the pose must leave the list. */
const knownWrongLines = (issues: readonly Issue[]): LintLine[] =>
  issues.some(isFalseClaim)
    ? issues.map((issue) => (isFalseClaim(issue) ? { ...issue, severity: 'warning' } : issue))
    : [...issues, { severity: 'error', message: 'every claim of "expect" holds: take it off the list poses/known-wrong.json' }];

/** What the body cannot do, and what the pose says about other poses that is not so. */
const lintLines = (pose: PoseSpec, find: PoseFinder, knownWrong: ReadonlySet<PoseSpec>): LintLine[] => [
  ...(knownWrong.has(pose) ? knownWrongLines(validatePose(pose)) : validatePose(pose)),
  ...counterposeProblems(pose, find).map(({ message }) => ({ severity: 'error', message } as const)),
];

const linesFor = ({ id }: PoseSpec, issues: readonly LintLine[]): string[] =>
  issues.length === 0
    ? [`ok    ${id}`]
    : issues.map(({ severity, message }) => `${severity === 'error' ? 'FAIL' : 'warn'}  ${id}: ${message}`);

/**
 * Whether a real body can do the poses, and whether each pose they name exists: in the library, or among the poses that
 * are checked together. A warning is said out loud and fails nothing. `knownWrong` goes with E6-11.
 */
export const lintReport = (poses: readonly PoseSpec[], library: PoseShelf, knownWrong: ReadonlySet<PoseSpec> = new Set()): Report => {
  const find = poseFinder({ own: new Map(poses.map((pose) => [pose.id, pose])), library });
  const checked = poses.map((pose) => ({ pose, issues: lintLines(pose, find, knownWrong) }));
  const wrong = checked.filter(({ issues }) => issues.some(({ severity }) => severity === 'error')).length;
  const doubtful = checked.filter(({ issues }) => issues.length > 0).length - wrong;
  const sound = `${poses.length - wrong}/${poses.length} poses sound`;
  return {
    text: [
      ...checked.flatMap(({ pose, issues }) => linesFor(pose, issues)),
      '',
      doubtful > 0 ? `${sound} (${doubtful} with warnings)\n` : `${sound}\n`,
    ].join('\n'),
    failed: wrong > 0,
  };
};
