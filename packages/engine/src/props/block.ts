/**
 * A yoga block under a landmark. It bears what it is placed by: the landmark, a hand or the hips, is on its upper face. It
 * never sinks into the floor: under a landmark that is lower than the block is high it stands on the floor, and the pose
 * has to bring the hand up to it, because a prop never moves the figure. `rotation` turns it about z, the way the figure
 * faces.
 */
import { axisAngleDeg } from '../core/quat.js';
import type { Box } from './primitives.js';
import type { PropModule, PropOf } from './shapes.js';

/** The file gives width and height. A real block is 9 inches wide and 6 deep. */
const DEPTH_OF_WIDTH = 6 / 9;

type Block = PropOf<'block'>;

/** How far its underside is tilted, as the cosine and the sine of the turn. */
const tiltOf = ({ rotation }: Block): readonly [number, number] => {
  const angle = (rotation * Math.PI) / 180;
  return [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
};

/** From its middle straight up to the face above it. */
const upToFace = (block: Block): number => {
  const [cos, sin] = tiltOf(block);
  return Math.min(block.height / 2 / cos, block.width / 2 / sin);
};

/** From its middle down to the height of its lowest edge. */
const downToEdge = (block: Block): number => {
  const [cos, sin] = tiltOf(block);
  return (block.height * cos + block.width * sin) / 2;
};

export const blockShapes: PropModule<'block'> = (prop, skeleton) => {
  const [x, y, z] = skeleton.landmarks[prop.at];
  const block: Box = {
    kind: 'box',
    centre: [x, Math.max(y - upToFace(prop), downToEdge(prop)), z],
    size: [prop.width, prop.height, prop.width * DEPTH_OF_WIDTH],
    turn: axisAngleDeg([0, 0, 1], prop.rotation),
  };
  return { drawn: [block], solid: [block] };
};
