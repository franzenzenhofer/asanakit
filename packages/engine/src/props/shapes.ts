/** What a prop module takes and gives back. */
import type { Skeleton } from '../core/types.js';
import type { Prop } from '../format/schema.js';
import type { Primitive } from './primitives.js';

export type PropOf<T extends Prop['type']> = Extract<Prop, { type: T }>;

export interface PropShapes {
  /** What a picture shows of the prop, from any camera. */
  readonly drawn: readonly Primitive[];
  /** What the 3D model is built of. */
  readonly solid: readonly Primitive[];
}

/** One prop type. The figure is given because a prop may be held by a hand. */
export type PropModule<T extends Prop['type']> = (prop: PropOf<T>, skeleton: Skeleton) => PropShapes;
