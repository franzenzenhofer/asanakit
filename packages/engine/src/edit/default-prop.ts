import type { LandmarkId } from '../core/types.js';
import { propSchema, type PoseSpec } from '../format/index.js';

type Prop = PoseSpec['props'][number];

export type PropType = Prop['type'];

/** Where a prop that has to touch the body starts out. The schema has no default for this. */
const ANCHORS: Partial<Record<PropType, Readonly<Record<string, LandmarkId>>>> = {
  block: { at: 'handTipL' },
  strap: { from: 'handTipL', to: 'toeL' },
};

/**
 * A new prop arrives fully specified, with every number filled in, because nobody should
 * have to invent the width of a yoga mat. The numbers are the schema's own defaults, so
 * one can never be right in the parser and wrong in an editor.
 */
export const defaultProp = (type: PropType): Prop => propSchema.parse({ type, ...ANCHORS[type] });
