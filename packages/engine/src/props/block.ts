/** A yoga block with its middle at a landmark. `rotation` turns it about z, the way the figure faces. */
import { axisAngleDeg } from '../core/quat.js';
import type { Box } from './primitives.js';
import type { PropModule } from './shapes.js';

/** The file gives width and height. A real block is 9 inches wide and 6 deep. */
const DEPTH_OF_WIDTH = 6 / 9;

export const blockShapes: PropModule<'block'> = ({ at, rotation, width, height }, skeleton) => {
  const block: Box = {
    kind: 'box',
    centre: skeleton.landmarks[at],
    size: [width, height, width * DEPTH_OF_WIDTH],
    turn: axisAngleDeg([0, 0, 1], rotation),
  };
  return { drawn: [block], solid: [block] };
};
