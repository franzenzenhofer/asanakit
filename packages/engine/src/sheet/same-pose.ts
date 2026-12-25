import { readJoint, writeJoint, type FigureInput, type JointValueInput } from '../edit/joints.js';
import { roundedForFile, serializePose, type PoseSpecInput } from '../format/index.js';

/** Rounded first: a trace of a turn that a file would hold as 0 is a joint at rest. */
const oneSpelling = (value: JointValueInput): JointValueInput => {
  const { flex, abduct, twist } = readJoint(value);
  return writeJoint({ flex: roundedForFile(flex), abduct: roundedForFile(abduct), twist: roundedForFile(twist) });
};

/** The pose with every joint in one spelling: `60`, `{ flex: 60 }` and `{ extend: -60 }` are the same knee. */
const inOneSpelling = (pose: PoseSpecInput): PoseSpecInput => {
  const joints: FigureInput['joints'] = Object.fromEntries(
    Object.entries(pose.figure?.joints ?? {}).map(([bone, value]) => [bone, oneSpelling(value)]),
  );
  return { ...pose, figure: { ...pose.figure, joints } };
};

/** Whether two poses say the same. How they were written down does not count. */
export const samePose = (a: PoseSpecInput, b: PoseSpecInput): boolean =>
  serializePose(inOneSpelling(a)) === serializePose(inOneSpelling(b));
