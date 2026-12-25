import { problemOf, withoutLines, type Locate, type PoseSpec, type Problem } from '../format/index.js';
import type { PoseFinder } from '../sheet/index.js';

/**
 * Every counterpose that is no pose. A pose alone cannot know it, so whoever has the poses asks here: the build of a
 * library, and lint of a file with the library in use.
 */
export const counterposeProblems = (pose: PoseSpec, find: PoseFinder, locate: Locate = withoutLines): Problem[] =>
  pose.counterposes.flatMap((id, index) =>
    (find(id) === undefined ? [problemOf({ code: 'unknown-counterpose', pose: id }, locate(['counterposes', index]))] : []));
