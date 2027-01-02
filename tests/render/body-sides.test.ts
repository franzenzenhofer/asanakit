/**
 * The left and the right side of the body are told apart by their tone, in every style. The tone says which side
 * a limb belongs to and nothing else: not how far it is, not where the camera stands, not which leg is in front.
 * The trunk is in the middle and has the tone of the right side, like the spine. In a style with a body the collarbones
 * and the hips are part of it, so there a limb begins at the shoulder or at the hip joint.
 * Whether both tones can be printed is tested beside the styles (packages/engine/src/render/styles.test.ts). That holds
 * for every limb in every picture, because a limb has the full strength of its tone wherever it is.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type BoneId,
  type CameraPresetId,
  mirrorPose,
  type PoseSpec,
  renderSvg,
  STYLE_IDS,
  type StyleId,
  STYLES,
} from '@franzenzenhofer/asanakit-engine';

const library = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

/** Every limb from its root at the trunk to its tip. */
const LEFT_LIMBS: readonly (readonly BoneId[])[] = [
  ['clavicleL', 'upperArmL', 'forearmL', 'handL'],
  ['hipL', 'thighL', 'shinL', 'footL'],
];
const RIGHT_LIMBS: readonly (readonly BoneId[])[] = [
  ['clavicleR', 'upperArmR', 'forearmR', 'handR'],
  ['hipR', 'thighR', 'shinR', 'footR'],
];

/** `left` and `right` are the exact profiles, `side` is the turned one most poses are drawn from. */
const CAMERAS: readonly CameraPresetId[] = ['left', 'right', 'side', 'front', 'back'];

const warrior = poseOf('virabhadrasana-a');
const POSES: readonly { readonly name: string; readonly pose: PoseSpec }[] = [
  { name: 'virabhadrasana-a', pose: warrior },
  { name: 'virabhadrasana-a, mirrored', pose: mirrorPose(warrior) },
  // The arms and the legs cross the middle of the body here, so a side is not where it usually is.
  { name: 'garudasana', pose: poseOf('garudasana') },
];

/** The colour of every bone in a picture. A pen mark is a filled outline, a ruled line is a stroke. */
const tonesOf = (svg: string): ReadonlyMap<string, string> =>
  new Map(
    [...svg.matchAll(/<path data-bone="(\w+)"[^>]*>/g)].map(([mark, bone = '']) => {
      const colour = / (?:fill|stroke)="(#[0-9a-f]{6})"/.exec(mark)?.[1];
      if (colour === undefined) throw new Error(`${bone} is drawn without a colour`);
      return [bone, colour];
    }),
  );

const limbTones = (svg: string, limbs: readonly (readonly BoneId[])[]): (string | undefined)[][] => {
  const tones = tonesOf(svg);
  return limbs.map((limb) => limb.map((bone) => tones.get(bone)));
};

/** The collarbones and the hips are marks of their own in a line figure only, and there not when they point at the camera: then the limb begins at the spine. */
const drawnIn = (style: StyleId, limbs: readonly (readonly BoneId[])[], tones: ReadonlyMap<string, string>): readonly (readonly BoneId[])[] =>
  limbs.map((limb) => (STYLES[style].figure.body === 'line' && tones.has(limb[0] as BoneId) ? limb : limb.slice(1)));

const allIn = (tone: string, limbs: readonly (readonly BoneId[])[]): string[][] => limbs.map((limb) => limb.map(() => tone));

const expectTwoSides = (pose: PoseSpec, style: StyleId, camera: CameraPresetId): void => {
  const { stroke, strokeLeft } = STYLES[style].figure;
  const svg = renderSvg(pose, { style, camera });
  const tones = tonesOf(svg);
  const [left, right] = [drawnIn(style, LEFT_LIMBS, tones), drawnIn(style, RIGHT_LIMBS, tones)];
  expect(limbTones(svg, left), `left limbs, camera ${camera}`).toEqual(allIn(strokeLeft, left));
  expect(limbTones(svg, right), `right limbs, camera ${camera}`).toEqual(allIn(stroke, right));
  // A mark that lets the paper through would print paler than the tone that was tested against the paper.
  // Only the shade on the back of the head may be seen through.
  const seeThrough = (svg.match(/<(?:g|path)\b[^>]* opacity=[^>]*>/g) ?? []).filter((tag) => !/data-part="occiput"/.test(tag));
  expect(seeThrough, `see-through marks, camera ${camera}`).toEqual([]);
};

describe.each(STYLE_IDS)('style %s', (style) => {
  test('in a profile of Warrior I the two thighs have different tones', () => {
    const tones = tonesOf(renderSvg(warrior, { style, camera: 'side' }));
    expect(tones.get('thighL')).toBeDefined();
    expect(tones.get('thighL')).not.toBe(tones.get('thighR'));
  });

  test.each(POSES)('each limb of $name has the tone of its side from root to tip, from five cameras', ({ pose }) => {
    for (const camera of CAMERAS) expectTwoSides(pose, style, camera);
  });
});
