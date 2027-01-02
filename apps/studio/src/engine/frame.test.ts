import { describe, expect, it } from 'vitest';
import { renderSvg, STYLE_IDS, STYLES, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { AIR, contentOf, standFilling, standIn, standLarge } from './frame.js';
import { libraryPoses } from './library.js';
import { figurePicture, pictureOf, type StyledView } from './render.js';

const poses = libraryPoses().map(({ pose }) => pose);
const SIZE = { width: 171, height: 168 };

/** The places in a path where a line ends. */
const endsIn = (svg: string): (readonly [number, number])[] =>
  [...svg.matchAll(/<path data-(?:bone|part)="\w+"[^>]* d="([^"]+)"/g)].flatMap(([, d = '']) =>
    [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)(?=[MLQCAZ]|$)/g)].map(([, x, y]) => [Number(x), Number(y)] as const));

describe('the one figure of a screen', () => {
  const content = { width: 1, middle: 0.25, above: 0.7, below: 0.1 };

  it('is as wide or as high as its place, whichever comes first, and stands in the middle', () => {
    const wide = standFilling({ width: 216, height: 400 }, content);
    expect(wide).toMatchObject({ scale: 200, middle: 0.25 });
    expect(wide.floor - 0.7 * 200 - AIR).toBeCloseTo(400 - AIR - wide.floor - 0.1 * 200);
    const high = standFilling({ width: 1000, height: 416 }, content);
    expect(high.scale).toBeCloseTo(500);
    expect(high.floor - 0.7 * high.scale).toBeCloseTo(AIR);
  });

  it('is larger than in a row, and no end of a line is cut off', () => {
    const size = { width: 366, height: 300 };
    for (const pose of poses) {
      const view: StyledView = { pose, style: 'stick' };
      const [alone, among] = [{ fills: 'middle' } as const, {}].map((company) => pictureOf(view, size, company).options.stand.scale);
      expect(alone, pose.id).toBeGreaterThanOrEqual(among ?? Infinity);
      const bones = figurePicture(view, size, { fills: 'middle' }).svg.replaceAll(/<path data-part="[^>]*>/g, '');
      for (const [x, y] of endsIn(bones)) expect(x > 0 && x < size.width && y > 0 && y < size.height, `${pose.id} at ${x}, ${y}`).toBe(true);
    }
  });
});

describe('a figure in a tile', () => {
  it('is larger than beside others when it is low, and has the same floor as one that stands', () => {
    const low = { width: 0.5, middle: 0, above: 0.5, below: 0.02 };
    const standing = standIn(SIZE, { width: 0.4, above: 1, below: 0.02 });
    const [large, among] = [standLarge(SIZE, low), standIn(SIZE, low)];
    expect(large.scale).toBeGreaterThan(among.scale);
    expect(large.floor).toBe(standing.floor);
    expect(large.floor - low.above * large.scale).toBeGreaterThanOrEqual(AIR - 1e-9);
  });

  it('is cut off nowhere', () => {
    for (const pose of poses) {
      const bones = figurePicture({ pose, style: 'stick' }, SIZE, { fills: 'floor' }).svg.replaceAll(/<path data-part="[^>]*>/g, '');
      for (const [x, y] of endsIn(bones)) expect(x > 0 && x < SIZE.width && y > 0 && y < SIZE.height, `${pose.id} at ${x}, ${y}`).toBe(true);
    }
  });
});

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

  it('cuts nothing off', () => {
    for (const pose of poses) {
      const ends = endsIn(figurePicture({ pose, style }, SIZE).svg);
      expect(ends.length, pose.id).toBeGreaterThan(0);
      for (const [x, y] of ends) expect(x > 0 && x < SIZE.width && y > 0 && y < SIZE.height, `${pose.id} at ${x}, ${y}`).toBe(true);
    }
  });
});
