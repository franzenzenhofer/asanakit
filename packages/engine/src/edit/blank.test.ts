import { describe, expect, it } from 'vitest';
import { poseSchema } from '../format/index.js';
import { blankPose } from './blank.js';
import { defaultProp, type PropType } from './default-prop.js';

describe('blankPose', () => {
  it('is a valid pose, and a new one every time', () => {
    expect(poseSchema.safeParse(blankPose()).error).toBeUndefined();
    expect(blankPose()).toEqual(blankPose());
    expect(blankPose()).not.toBe(blankPose());
  });
});

describe('defaultProp', () => {
  const types: readonly PropType[] = ['ground', 'mat', 'block', 'strap', 'wall', 'bolster', 'chair', 'blanket'];

  it.each(types)('a new %s is valid in a pose and has every value filled in', (type) => {
    const prop = defaultProp(type);
    expect(poseSchema.parse({ ...blankPose(), props: [prop] }).props).toEqual([prop]);
  });
});
