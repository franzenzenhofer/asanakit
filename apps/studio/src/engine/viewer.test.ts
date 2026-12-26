import { solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { createViewer } from '@franzenzenhofer/asanakit-three/viewer';
import { describe, expect, it } from 'vitest';
import { libraryPose } from './library.js';
import { figureIn3d, loadViewer, turnWords } from './viewer.js';

const PAPER = '#fcfbf7';

const chair = libraryPose('utkatasana');
if (chair === undefined) throw new Error('no Chair Pose');

describe('the figure in 3D', () => {
  it('is the solved pose with its props and muscles, in the style of the drawings', () => {
    const { skeleton, options } = figureIn3d({ ...chair, style: 'stick' }, PAPER);
    expect(skeleton).toEqual(solvePose(chair.pose));
    expect(options).toMatchObject({ ...chair.pose.muscles, props: chair.pose.props, style: { id: 'stick', figure: STYLES.stick.figure } });
  });

  it('stands on the paper of the page, and its open head shows that paper', () => {
    expect(figureIn3d({ ...chair, style: 'stick' }, PAPER).options.style).toMatchObject({ background: PAPER, head: { ...STYLES.stick.head, fill: PAPER } });
  });

  it('keeps a head that is filled', () => {
    expect(figureIn3d({ ...chair, style: 'solid' }, PAPER).options.style).toMatchObject({ id: 'solid', background: PAPER, head: STYLES.solid.head });
  });
});

it('the viewer comes from the package when it is asked for', async () => {
  expect(await loadViewer()).toBe(createViewer);
});

describe('how far a figure is turned, in words', () => {
  it.each([
    ['front', 'Turned 0 degrees.'],
    ['back', 'Turned 180 degrees.'],
    [{ azimuth: -45, elevation: 10 }, 'Turned 45 degrees, from 10 degrees above.'],
    [{ azimuth: 30, elevation: -25 }, 'Turned 30 degrees, from 25 degrees below.'],
    [{ azimuth: 270 }, 'Turned 90 degrees.'],
    [{ azimuth: -360 }, 'Turned 0 degrees.'],
  ] as const)('%o is "%s"', (camera, words) => {
    expect(turnWords(camera)).toBe(words);
  });
});
