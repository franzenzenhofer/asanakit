import { setImmediate } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { renderSvg, STYLE_IDS, STYLES, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { contentOf } from './frame.js';
import { libraryPoses } from './library.js';
import { figurePicture, pictureOf, type StyledView } from './render.js';

/** Every asana of the library: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const poses = libraryPoses().map(({ pose }) => pose);
const SIZE = { width: 171, height: 168 };

/** The places in a path where a line ends. */
const endsIn = (svg: string): (readonly [number, number])[] =>
  [...svg.matchAll(/<path data-(?:bone|part)="\w+"[^>]* d="([^"]+)"/g)].flatMap(([, d = '']) =>
    [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)(?=[MLQCAZ]|$)/g)].map(([, x, y]) => [Number(x), Number(y)] as const));

describe.each(STYLE_IDS)('the frame of a figure in %s', (style) => {
  it('holds every asana of the library as it is drawn', () => {
    const line = STYLES[style].figure.strokeWidth;
    const outside = (pose: PoseSpec): boolean => {
      const bare = { ...pose, props: [], annotations: [] };
      const { width, middle, above, below } = contentOf(bare, { style });
      // One unit is one body height, and its origin is that of the room.
      const svg = renderSvg(bare, { style, width: 0, stand: { scale: 1000, floor: 0, middle: 0 }, muscles: false });
      return endsIn(svg).some(([x, y]) => Math.abs(x / 1000 - middle) > width / 2 + line || -y / 1000 > above + line || y / 1000 > below + line);
    };
    expect(poses.filter(outside).map(({ id }) => id)).toEqual([]);
  });

  it('is the room the engine fits a picture to: alone in its place a figure has the scale and the floor of that room', () => {
    for (const pose of poses) {
      const view: StyledView = { pose, style };
      const { options: { stand } } = pictureOf(view, SIZE, {});
      const { width, above, below } = contentOf(pose, { style });
      expect(stand.scale * width, pose.id).toBeLessThan(SIZE.width);
      expect(stand.floor - stand.scale * above, pose.id).toBeGreaterThan(0);
      expect(stand.floor + stand.scale * below, pose.id).toBeLessThan(SIZE.height);
    }
  });

  it('cuts nothing off', async () => {
    for (const pose of poses) {
      // So that the worker can answer the test runner, as in tests/render/breathe.ts.
      await setImmediate();
      const ends = endsIn(figurePicture({ pose, style }, SIZE).svg);
      expect(ends.length, pose.id).toBeGreaterThan(0);
      for (const [x, y] of ends) expect(x > 0 && x < SIZE.width && y > 0 && y < SIZE.height, `${pose.id} at ${x}, ${y}`).toBe(true);
    }
  });
});
