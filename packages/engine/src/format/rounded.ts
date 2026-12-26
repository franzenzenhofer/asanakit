import { isExtension, isMap } from './extensions.js';
import { roundedForFile } from './numbers.js';

/**
 * The same document with the numbers a file can hold: section 12 of the spec. What is solved and drawn is then what is written and
 * hashed. Where the roll of a bone breaks, less than a millionth of a degree moves a wrist, so rounding later would be too late.
 * The values of other programs are not ours to round.
 */
export const rounded = <Value>(value: Value): Value => {
  const inside = (inner: unknown): unknown => {
    if (typeof inner === 'number') return roundedForFile(inner);
    if (Array.isArray(inner)) return inner.map(inside);
    if (!isMap(inner)) return inner;
    return Object.fromEntries(Object.entries(inner).map(([key, item]) => [key, isExtension(key) ? item : inside(item)]));
  };
  // Every value keeps its place and its type.
  return inside(value) as Value;
};
