import { blankPose, completePose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { checked } from '../state/checked.js';

type PropInput = NonNullable<PoseSpecInput['props']>[number];

/**
 * What to SHOW for a prop. A pose file leaves out anything it is happy to take
 * the default for - `- type: mat` is a whole, valid, 1.35-long yoga mat - so the
 * panel displays the prop as the engine completes it, not as the YAML spells it.
 * Otherwise every unwritten field would read 0, which is not a default: it is a
 * lie about the object on the floor.
 *
 * It is completed in a pose of its own, so that a mistake elsewhere in the open
 * pose does not empty the panel.
 */
export const shownProp = (prop: PropInput): Record<string, unknown> => {
  const { spec } = checked(() => completePose({ ...blankPose(), props: [prop] }));
  return { ...prop, ...spec?.props[0] };
};
