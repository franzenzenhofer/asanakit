/** The one list of prop modules. A prop type of the format that is missing here does not compile. */
import type { Skeleton } from '../core/types.js';
import type { Prop } from '../format/schema.js';
import { blockShapes } from './block.js';
import type { FlatProp } from './flat.js';
import { matShapes } from './mat.js';
import type { PropShapes } from './shapes.js';

/** A prop that stands in the room. */
export type SolidProp = Exclude<Prop, FlatProp>;

export const propShapes = (prop: SolidProp, skeleton: Skeleton): PropShapes => {
  switch (prop.type) {
    case 'mat':
      return matShapes(prop, skeleton);
    case 'block':
      return blockShapes(prop, skeleton);
  }
};
