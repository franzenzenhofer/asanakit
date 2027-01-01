import { completePose, validatePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { borrowed } from './borrowed.js';
import { libraryPoses } from './library.js';

const libraryPose = (id: string) => {
  const found = libraryPoses().find(({ pose }) => pose.id === id);
  if (found === undefined) throw new Error(`no ${id}`);
  return found.pose;
};
const codesOf = (pose: Parameters<typeof completePose>[0]): string[] => validatePose(completePose(pose)).map(({ code }) => code);

describe('a part of another asana', () => {
  it('takes the hands from the floor when it has them in the air, and nothing asks for them', () => {
    const next = borrowed(libraryPose('adho-mukha-svanasana'), libraryPose('virabhadrasana-b'), 'arms');
    expect(next.contact?.filter((point) => /^(wrist|handTip)/.test(point))).toEqual([]);
    expect(codesOf(next)).not.toContain('contact-off-ground');
  });

  it('brings its side along', () => {
    const next = borrowed(libraryPose('tadasana'), libraryPose('virabhadrasana-b'), 'legs');
    expect(next.shows).toBe(libraryPose('virabhadrasana-b').shows);
    expect(codesOf(next)).not.toContain('side-missing');
  });
});
