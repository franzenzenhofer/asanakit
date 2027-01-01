/** Whether an asana that is being changed is again what it was at the start. */
import { canonicalPose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

export interface StartComparer {
  /** Whether it says the same as the start, however it came there. */
  readonly isStart: (asana: PoseSpecInput) => boolean;
  /**
   * The same without regard to `expect`. A change takes away the claims that it makes false, and the way back to the first body
   * does not bring them along.
   */
  readonly hasStartBody: (asana: PoseSpecInput) => boolean;
}

/** To compare takes too long for every move of a finger, so ask after it. The same asana is compared once. */
export const compareWithStart = (start: PoseSpecInput): StartComparer => {
  const first = canonicalPose(start);
  const known = new WeakMap<PoseSpecInput, boolean>([[start, true]]);
  const isSame = (asana: PoseSpecInput): boolean => asana.by === start.by && canonicalPose(asana) === first;
  return {
    isStart: (asana): boolean => {
      const answer = known.get(asana) ?? isSame(asana);
      known.set(asana, answer);
      return answer;
    },
    hasStartBody: (asana): boolean => isSame({ ...asana, expect: start.expect }),
  };
};
