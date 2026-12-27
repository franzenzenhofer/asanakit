/** What `list`, `landmarks`, `validate` and `lint` say, as text. Nothing here reads a file or prints. */
import {
  type Bundle, counterposeProblems, FormatError, type Issue, LANDMARK_IDS, type LibraryListing, type PoseFinder, poseFinder,
  type PoseShelf, type PoseSpec, readBundle, type Skeleton, textOfFile, validatePose,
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

const landmarkLine = (name: string, cells: readonly string[]): string =>
  `${name.padEnd(10)}${cells.map((cell) => cell.padStart(8)).join('')}\n`;

/** Three decimals tell more than any limit of `lint` asks for. Adding 0 takes the sign from a zero. */
const thousandths = (value: number): string => (Math.round(value * 1000) / 1000 + 0).toFixed(3);

/** Where every named point of a figure is, in body heights. */
export const landmarksText = ({ landmarks }: Pick<Skeleton, 'landmarks'>): string =>
  [
    landmarkLine('landmark', ['left', 'up', 'forward']),
    ...LANDMARK_IDS.map((id) => landmarkLine(id, landmarks[id].map(thousandths))),
  ].join('');

/** One document by its kind and id, and of several how many there are, those that only came along included. */
const contentsText = ({ header, documents, carried }: Bundle): string => {
  const names = [...(header === undefined ? [] : [header]), ...documents].map((document) => (document.kind === 'backup' ? 'backup' : `${document.kind} ${document.id}`));
  const count = documents.length + carried.size;
  if (header === undefined) return count === 1 ? names.join() : `${count} documents`;
  return `${names[0]} with ${count} ${count === 1 ? 'document' : 'documents'}`;
};

const failure = ({ message }: FormatError): Report => ({ text: `FAIL  ${message}\n`, failed: true });

/** Whether a file follows the format, with one document of any kind or several. A wrong one is told with all its problems. */
export const formatReport = async (path: string, bytes: Uint8Array): Promise<Report> => {
  try {
    const bundle = await readBundle(textOfFile(bytes, path));
    if (bundle.problems.length > 0) return failure(new FormatError(path, bundle.problems));
    return { text: `ok    ${path}  (${contentsText(bundle)})\n`, failed: false };
  } catch (error) {
    if (error instanceof FormatError) return failure(error);
    throw error;
  }
};

type LintLine = Pick<Issue, 'severity' | 'message'>;

/** What the body cannot do, and what the pose says about other poses that is not so. */
const lintLines = (pose: PoseSpec, find: PoseFinder): LintLine[] => [
  ...validatePose(pose),
  ...counterposeProblems(pose, find).map(({ message }) => ({ severity: 'error', message } as const)),
];

const linesFor = ({ id }: PoseSpec, issues: readonly LintLine[]): string[] =>
  issues.length === 0
    ? [`ok    ${id}`]
    : issues.map(({ severity, message }) => `${severity === 'error' ? 'FAIL' : 'warn'}  ${id}: ${message}`);

/**
 * Whether a real body can do the poses, and whether each pose they name exists: in the library, or among the poses that
 * are checked together. A warning is said out loud and fails nothing.
 */
export const lintReport = (poses: readonly PoseSpec[], library: PoseShelf): Report => {
  const find = poseFinder({ own: new Map(poses.map((pose) => [pose.id, pose])), library });
  const checked = poses.map((pose) => ({ pose, issues: lintLines(pose, find) }));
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
