/** The one list of prop modules. A prop type of the format that is missing here does not compile. */
import type { Skeleton } from '../core/types.js';
import type { Prop } from '../format/schema.js';
import { blanketShapes } from './blanket.js';
import { blockShapes } from './block.js';
import { bolsterShapes } from './bolster.js';
import { chairShapes } from './chair.js';
import { groundShapes } from './ground.js';
import { matShapes } from './mat.js';
import type { PropShapes } from './shapes.js';
import { strapShapes } from './strap.js';
import { wallShapes } from './wall.js';

export const propShapes = (prop: Prop, skeleton: Skeleton): PropShapes => {
  switch (prop.type) {
    case 'ground':
      return groundShapes(prop, skeleton);
    case 'mat':
      return matShapes(prop, skeleton);
    case 'block':
      return blockShapes(prop, skeleton);
    case 'strap':
      return strapShapes(prop, skeleton);
    case 'wall':
      return wallShapes(prop, skeleton);
    case 'bolster':
      return bolsterShapes(prop, skeleton);
    case 'chair':
      return chairShapes(prop, skeleton);
    case 'blanket':
      return blanketShapes(prop, skeleton);
  }
};
