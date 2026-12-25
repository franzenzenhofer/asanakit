import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../core/vec2.js';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';
import { drawnLine, drawnPolygon, ellipsePath } from './hand.js';

const POSE = parsePose('asanakit: 3\nkind: pose\nid: t\nname: T\n', 't.pose.yaml');

const outlineOf = (part: string, width: number): string => {
  const svg = renderSvg(POSE, { width, height: (width * 4) / 3, title: true });
  const d = new RegExp(`<path data-(?:bone|part)="${part}"[^>]* d="([^"]+)"`).exec(svg)?.[1];
  if (d === undefined) throw new Error(`No outline for ${part}`);
  return d;
};

/** The area inside a closed outline (the shoelace formula). */
const inkArea = (d: string): number => {
  const points = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const twice = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length] ?? [x, y];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(twice) / 2;
};

describe('the 2D view is a DRAWING, not a projection of the model', () => {
  test('bones are pen marks, not ruled lines', () => {
    const svg = renderSvg(POSE);
    // A pen mark is a filled SHAPE - the outline of the ink the pen left - not a
    // path with a width. If this ever goes back to <line>, the 2D view has quietly
    // turned into a CAD plot, which is the one thing it must not be.
    expect(svg).toMatch(/<path data-bone="thighL"[^>]*fill="#/);
    expect(svg).not.toMatch(/<line data-bone=/);
  });

  test('the skull is drawn round, not struck with a compass', () => {
    expect(renderSvg(POSE)).toContain('data-part="head-rim"');
    expect(renderSvg(POSE)).not.toMatch(/<ellipse data-part="head"/);
  });

  test('a blueprint is RULED - that is what a blueprint is', () => {
    const svg = renderSvg(POSE, { style: 'blueprint' });
    expect(svg).toMatch(/<path data-bone="thighL"[^>]*fill="none"/);
    expect(svg).not.toContain('data-part="head-rim"');
  });

  test('a hand of 0 is a ruler: the line goes exactly where it was told', () => {
    expect(drawnLine([0, 0], [10, 0], { hand: 0, width: 4 })).toBe('M0,0L10,0');
  });

  test('ruled shapes hold the bare corners, rounded, closed only when asked', () => {
    const corners: Vec2[] = [[0.12345, -0.0001], [10, 0], [10, 1e-7], [-3.14159, 12.5]];
    const ruler = { hand: 0, width: 4 };
    expect(drawnPolygon(corners, ruler)).toBe('M0.123,0L10,0L10,0L-3.142,12.5Z');
    expect(drawnPolygon(corners, ruler, false)).toBe('M0.123,0L10,0L10,0L-3.142,12.5');
  });

  test('the bare ellipse is four cubic curves', () => {
    expect(ellipsePath({ centre: [50, 40], radii: [10, 20] })).toBe('M60,40C60,51.046,55.523,60,50,60C44.477,60,40,51.046,40,40C40,28.954,44.477,20,50,20C55.523,20,60,28.954,60,40Z');
  });

  test('a hand bows off the straight line - but not by much', () => {
    // The line runs along y = 0, so every y in the outline is the pen's own width
    // plus however far the hand strayed. It must be a line, not a scribble.
    const d = drawnLine([0, 0], [100, 0], { hand: 1, width: 6 });
    const nums = [...d.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
    const ys = nums.filter((_, i) => i % 2 === 1);
    const strayed = Math.max(...ys.map(Math.abs));
    expect(strayed).toBeGreaterThan(0);
    expect(strayed).toBeLessThan(10);
  });

  test('the same pose draws the same picture, forever', () => {
    // The wobble is a hash of the line's own endpoints, never a random number:
    // a drawing that changed on every render could not be a golden output.
    expect(renderSvg(POSE)).toBe(renderSvg(POSE));
    expect(renderSvg(POSE, { camera: 'right' })).not.toBe(renderSvg(POSE, { camera: 'front' }));
  });

  test.each(['thighL', 'spine', 'handR', 'footL', 'head-rim'])('%s is the same mark at 45 units wide as at 450', (part) => {
    // A sheet cell is about 45 mm wide and one unit is one mm. perfect-freehand
    // has limits in absolute units, and at that size they turned marks into blobs.
    const share = (width: number): number => inkArea(outlineOf(part, width)) / width ** 2;
    expect(share(45) / share(450)).toBeGreaterThan(0.95);
    expect(share(45) / share(450)).toBeLessThan(1.05);
  });

  test('two different bones do not get the same wander', () => {
    const a = drawnLine([0, 0], [50, 0], { hand: 1, width: 4 });
    const b = drawnLine([0, 20], [50, 20], { hand: 1, width: 4 });
    expect(a).not.toBe(b.replaceAll('20', '0'));
  });
});
