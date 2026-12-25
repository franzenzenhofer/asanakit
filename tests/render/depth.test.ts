/**
 * What lies in front is drawn in front, and nothing is paler for being far away. Where the pen is lifted, because one line
 * of the figure runs behind another, is tested in `gaps.test.ts`.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, type CameraPresetId, parsePose, type PoseSpec, renderSvg, type RenderOptions, STYLE_IDS, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { leftSideTones } from './ink.js';

const library = bundledLibrary();
const bundled = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};
const poseWith = (yaml: string): PoseSpec => parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\n${yaml}\n`);

/** The marks of a picture in the order they go down, by the name of their bone, part or prop. */
const marksOf = (pose: PoseSpec, options: RenderOptions): string[] =>
  [...renderSvg(pose, options).matchAll(/data-(?:bone|part|prop|joint)="(\w+)"/g)].map(([, mark = '']) => mark);

const isOver = (marks: readonly string[], upper: string, lower: string): boolean => {
  const [above, below] = [marks.indexOf(upper), marks.indexOf(lower)];
  if (above < 0 || below < 0) throw new Error(`${upper} or ${lower} is not drawn`);
  return above > below;
};

const CAMERAS: readonly CameraPresetId[] = ['front', 'back', 'left', 'right'];

describe('the head and the trunk of a figure that leans forward', () => {
  test.each([['front', true], ['back', false], ['left', true], ['right', true]] as const)('from the %s: the head over the trunk is %s', (camera, isHeadOver) => {
    expect(isOver(marksOf(bundled('ardha-uttanasana'), { style: 'silhouette', camera }), 'head', 'torso')).toBe(isHeadOver);
  });
});

/** The right arm lies across the chest, a hand's breadth in front of it. */
const ACROSS = poseWith('figure: { aim: { upperArmR: { azimuth: 20, elevation: -35 }, forearmR: { azimuth: 90, elevation: -10 } } }');

describe('a limb that crosses the trunk', () => {
  test.each(STYLE_IDS)('%s: is over it from the near side and under it from the far side', (style) => {
    const trunk = STYLES[style].figure.body === 'line' ? 'spine' : 'torso';
    expect(isOver(marksOf(ACROSS, { style, camera: 'front' }), 'forearmR', trunk)).toBe(true);
    expect(isOver(marksOf(ACROSS, { style, camera: 'back' }), 'forearmR', trunk)).toBe(false);
  });
});

describe('nothing is pale for being far away', () => {
  test.each(STYLE_IDS)('%s: both legs of skandasana have full strength from every side', (style) => {
    for (const camera of [...CAMERAS, 'three-quarter', 'side'] as const) {
      const bones = [...renderSvg(bundled('skandasana'), { style, camera, muscles: false }).matchAll(/<(?:g|path)[^>]* opacity="[^"]*"[^>]*>/g)];
      // The shade on the back of the head is the one thing that may be seen through.
      expect(bones.map(([tag]) => tag).filter((tag) => !tag.includes('data-part="occiput"')), camera).toEqual([]);
    }
  });

  test('in the picture the grey of a far left leg is the grey of the style', () => {
    const grey = parseInt(STYLES.stick.figure.strokeLeft.slice(1, 3), 16) / 255;
    for (const camera of ['front', 'back', 'left'] as const) {
      const tones = leftSideTones(bundled('skandasana'), camera);
      expect(tones.length).toBeGreaterThan(50);
      expect(Math.max(...tones), camera).toBeCloseTo(grey, 2);
      expect(Math.min(...tones), camera).toBeCloseTo(grey, 2);
    }
  });
});

describe('a prop is sorted in with the body', () => {
  /** A block at the end of an arm that is stretched forward, so it stands well in front of the trunk. */
  const HELD = poseWith('figure: { joints: { upperArmR: { flex: 90 } } }\nprops: [{ type: block, at: handTipR, width: 0.5, height: 0.4 }]');
  /** A blanket so thick and narrow that it is a wall a step in front of the figure. */
  const WALL = poseWith('props: [{ type: blanket, at: [0, 0.5], width: 1.2, length: 0.05, thickness: 1.3 }]');
  const BODY = ['spine', 'thighL', 'footR', 'head'];

  test.each(['stick', 'blueprint'] as const)('%s: a block in front of the trunk is over it, and behind the figure it is under it', (style) => {
    expect(isOver(marksOf(HELD, { style, camera: 'front' }), 'block', 'spine')).toBe(true);
    expect(isOver(marksOf(HELD, { style, camera: 'back' }), 'block', 'spine')).toBe(false);
  });

  test.each(['stick', 'blueprint', 'silhouette', 'anatomy'] as const)('%s: a wall in front of the figure is over all of it, and behind it under all', (style) => {
    const [front, back] = (['front', 'back'] as const).map((camera) => marksOf(WALL, { style, camera })) as [string[], string[]];
    const body = BODY.filter((part) => front.includes(part));
    expect(body.length).toBeGreaterThan(2);
    for (const part of body) {
      expect(isOver(front, 'blanket', part), `front, ${part}`).toBe(true);
      expect(isOver(back, 'blanket', part), `back, ${part}`).toBe(false);
    }
  });

  test('a wall in front hides the figure, in a pen style too', () => {
    const inked = (camera: CameraInput): string => renderSvg(WALL, { camera });
    expect(inked('front')).toMatch(/<path data-part="prop-inside"[^>]*\/>\s*<path data-prop="blanket"/);
  });

  test('the mat lies under a figure from eye level and from above, also under one that lies on it', () => {
    for (const id of ['savasana', 'tadasana', 'balasana']) {
      for (const camera of [...CAMERAS, 'top', { azimuth: 30, elevation: 20 }] as const) {
        expect(marksOf(bundled(id), { camera })[0], `${id} from ${JSON.stringify(camera)}`).toBe('mat');
      }
    }
  });

  test('from under the floor the mat is over the figure', () => {
    const marks = marksOf(bundled('tadasana'), { camera: { azimuth: 0, elevation: -40 } });
    expect(isOver(marks, 'mat', 'thighL')).toBe(true);
  });
});

test('the dot of a joint is on its limb, and under what lies in front of the limb', () => {
  const marks = marksOf(ACROSS, { camera: 'back', styleOverride: { figure: { joints: 'dots' } } });
  expect(isOver(marks, 'elbowR', 'forearmR')).toBe(true);
  expect(isOver(marks, 'spine', 'wristR')).toBe(true);
});
