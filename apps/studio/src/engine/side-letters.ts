import type { BodySide, LandmarkId, PicturePoint, StyleId } from '@franzenzenhofer/asanakit-engine';

/** Where the letters R and L stand, in pixels from the left edge of the picture. */
export type SideLetters = Readonly<Record<BodySide, number>>;

const BLACK = { right: 'black', left: 'grey' } as const;

/** What the limbs of each side look like in each style, for the key in words. */
export const SIDE_NAMES: Readonly<Record<StyleId, Readonly<Record<BodySide, string>>>> = {
  stick: BLACK, blueprint: { right: 'dark blue', left: 'light blue' }, outline: BLACK, solid: BLACK, anatomy: BLACK,
};

/** Legs whose middles are nearer to each other than this, in body heights, are as good as one. */
const LEGS_APART = 0.08;

/** Two letters nearer than this from middle to middle, in pixels, read as one word: one letter and `--s2` of the design. */
const LETTERS_APART = 18;

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Below the outer end of each leg. Undefined when the legs lie over each other: then the key has to say it in words. */
export const sideLetters = (places: Readonly<Record<LandmarkId, PicturePoint>>, scale: number): SideLetters | undefined => {
  const right = [places.kneeR.x, places.ankleR.x, places.toeR.x];
  const left = [places.kneeL.x, places.ankleL.x, places.toeL.x];
  const apart = mean(left) - mean(right);
  const letters = apart > 0
    ? { right: Math.min(...right), left: Math.max(...left) }
    : { right: Math.max(...right), left: Math.min(...left) };
  const isClear = Math.abs(apart) >= LEGS_APART * scale && Math.abs(letters.left - letters.right) >= LETTERS_APART;
  return isClear ? letters : undefined;
};
