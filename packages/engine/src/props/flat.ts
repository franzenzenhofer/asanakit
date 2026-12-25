/**
 * The props that are still lines in the picture instead of things in the room, so they have no 3D shape.
 * E5-12 makes a module of each. Then this file, `render/flat-props.ts` and every use of `isFlat` have to go.
 */
import type { Prop } from '../format/schema.js';
import type { PropOf } from './shapes.js';

export type FlatProp = PropOf<'ground' | 'strap' | 'wall'>;

export const isFlat = (prop: Prop): prop is FlatProp =>
  prop.type === 'ground' || prop.type === 'strap' || prop.type === 'wall';
