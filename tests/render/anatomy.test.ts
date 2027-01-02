/** What of the muscles is seen in the picture. Where they lie in space: `body/muscle-strips.test.ts` of the engine. */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type BoneId, type CameraInput, mirrorPose, MUSCLE_IDS, type MuscleEntry, parsePose, type PoseSpec, renderSvg, type RenderOptions, solvePose, STYLE_IDS, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import { pathContours, type Point } from './path-points.js';

const poses = asanasFor(import.meta.url);

/** A figure that uses muscles, standing unless its joints say something else. */
const figureWith = (muscles: { readonly engaged?: readonly MuscleEntry[]; readonly stretched?: readonly MuscleEntry[] }, figure = ''): PoseSpec => {
  const { engaged = [], stretched = [] } = muscles;
  return parsePose(`asanakit: 4\nkind: pose\nid: sample\nname: Sample\nfigure: { ${figure} }\n`
    + `muscles: { engaged: [${engaged.join(', ')}], stretched: [${stretched.join(', ')}] }\n`);
};

const anatomySvg = (pose: PoseSpec, camera: CameraInput, more: RenderOptions = {}): string => renderSvg(pose, { style: 'anatomy', camera, ...more });

const drawnIn = (svg: string): Set<string> => new Set([...svg.matchAll(/data-muscle="(\w+)"/g)].map(([, id = '']) => id));

const CAMERAS = [['front', 0], ['back', 180], [{ azimuth: 45 }, 45], [{ azimuth: 200 }, 200]] as const;

describe.each([0, 90, 180, 270])('a figure turned by %d degrees', (yaw) => {
  test.each(CAMERAS)('from %j only the side that faces the camera has muscles', (camera, azimuth) => {
    const seen = drawnIn(anatomySvg(figureWith({ engaged: ['quadriceps', 'hamstrings', 'rectusAbdominis', 'erectorSpinae'] }, `root: { yaw: ${yaw} }`), camera));
    const facing = Math.cos(((yaw - azimuth) * Math.PI) / 180);
    // Halfway between the two, both may show. Turned a little from straight behind, the quadriceps comes round the outside of one thigh.
    if (facing > 0.8) expect([...seen].sort()).toEqual(['quadriceps', 'rectusAbdominis']);
    if (facing < -0.8) expect([...seen].filter((id) => id !== 'quadriceps').sort()).toEqual(['erectorSpinae', 'hamstrings']);
    expect(seen.size).toBeGreaterThan(0);
  });
});

test('straight from behind, the edge of the quadriceps is not drawn beside the hamstrings', () => {
  const both = figureWith({ engaged: ['quadriceps', 'hamstrings'] });
  expect([...drawnIn(anatomySvg(both, 'back'))]).toEqual(['hamstrings']);
  expect([...drawnIn(anatomySvg(both, 'front'))]).toEqual(['quadriceps']);
});

test('a scrap that the crossed shins leave of a hip flexor is not drawn, and the belly above them is', () => {
  const pose = bundledLibrary().poses.get('kukkutasana');
  if (pose === undefined) throw new Error('The library has no kukkutasana.');
  const seen = drawnIn(anatomySvg(pose, 'front'));
  expect(seen).toContain('rectusAbdominis');
  expect(seen).not.toContain('hipFlexors');
});

test('in the shoulder stand the spinal erectors are seen at the small of the back, and not as slivers beside the trapezius', () => {
  const pose = bundledLibrary().poses.get('salamba-sarvangasana');
  if (pose === undefined) throw new Error('The library has no salamba-sarvangasana.');
  const svg = anatomySvg(pose, 'front');
  const heightsOf = (id: string): number[] =>
    [...svg.matchAll(new RegExp(`<path data-muscle="${id}"[^>]* d="([^"]+)"`, 'g'))].flatMap(([, d = '']) => pathContours(d).flat().map(([, y]) => y));
  const erectors = heightsOf('erectorSpinae');
  expect(erectors.length).toBeGreaterThan(0);
  // Upside down: the small of the back is above the trapezius in the picture.
  expect(Math.max(...erectors)).toBeLessThan(Math.min(...heightsOf('trapezius')));
});

test.each(['dhanurasana', 'bhujangasana', 'tadasana'])('from behind no muscle of %s reaches into the head', (id) => {
  const pose = bundledLibrary().poses.get(id);
  if (pose === undefined) throw new Error(`The library has no ${id}.`);
  const svg = anatomySvg(pose, 'back');
  const [head = []] = [...svg.matchAll(/<path data-part="occiput" d="([^"]+)"/g)].map(([, d = '']) => pathContours(d).flat());
  const [top, bottom] = [Math.min(...head.map(([, y]) => y)), Math.max(...head.map(([, y]) => y))];
  const [left, right] = [Math.min(...head.map(([x]) => x)), Math.max(...head.map(([x]) => x))];
  const isInHead = ([x, y]: Point): boolean => ((2 * x - left - right) / (right - left)) ** 2 + ((2 * y - top - bottom) / (bottom - top)) ** 2 < 1;
  const muscles = [...svg.matchAll(/<path data-muscle="[^>]* d="([^"]+)"/g)].flatMap(([, d = '']) => pathContours(d).flat());
  expect(head.length).toBeGreaterThan(0);
  expect(muscles.filter(isInHead)).toEqual([]);
});

test('every muscle can be seen from somewhere on a standing figure, if no other one lies over it', () => {
  const cameras: CameraInput[] = ['front', 'back', 'left', 'right', { azimuth: 45 }, { azimuth: 135 }];
  const seen = new Set(MUSCLE_IDS.flatMap((id) => cameras.flatMap((camera) => [...drawnIn(anatomySvg(figureWith({ engaged: [id] }), camera))])));
  expect([...seen].sort()).toEqual([...MUSCLE_IDS].sort());
});

describe('a muscle that works and one that is stretched', () => {
  /** The outlines a muscle is drawn as on each of the two thighs, first laid down with the thigh itself. */
  const patches = (pose: PoseSpec): (readonly (readonly Point[])[])[] =>
    [...anatomySvg(pose, 'front').matchAll(/<path data-muscle="quadricepsL?"[^>]* d="([^"]+)"/g)].map(([, d = '']) => pathContours(d));

  test('are a full patch and stripes, so they are apart without a colour', () => {
    expect(Math.max(...patches(figureWith({ engaged: ['quadriceps'] })).map((contours) => contours.length))).toBe(1);
    expect(Math.max(...patches(figureWith({ stretched: ['quadriceps'] })).map((contours) => contours.length))).toBeGreaterThanOrEqual(4);
  });

  test('one that is in both lists is a full patch with narrower stripes on it', () => {
    const extent = (contours: readonly (readonly Point[])[], axis: 0 | 1): readonly [number, number] => {
      const along = contours.flat().map((point) => point[axis]);
      return [Math.min(...along), Math.max(...along)];
    };
    const [red, blue] = patches(figureWith({ engaged: ['quadricepsL'], stretched: ['quadricepsL'] })) as [Point[][], Point[][]];
    expect([red.length, blue.length >= 4]).toEqual([1, true]);
    for (const axis of [0, 1] as const) {
      const [[from, to], [first, last]] = [extent(red, axis), extent(blue, axis)];
      expect([first > from, last < to]).toEqual([true, true]);
    }
    const [[from, to], [first, last]] = [extent(red, 0), extent(blue, 0)];
    // The patch leans, so it reaches over more of the picture than it is wide.
    expect(last - first).toBeLessThan(0.8 * (to - from));
  });

  describe('with a side', () => {
    /** Each muscle that is seen, with what it does and where in the picture: from the front the left of the figure is at the right. */
    const seen = (pose: PoseSpec, more: RenderOptions = {}): string[] =>
      [...anatomySvg(pose, 'front', more).matchAll(/<path data-muscle="(\w+)" data-muscle-state="(\w+)"[^>]* d="([^"]+)"/g)].map(([, id, state, d = '']) => {
        const across = pathContours(d).flat().map(([x]) => x);
        return `${id} ${state} ${across.every((x) => x > MIDDLE) ? 'right' : 'left'}`;
      });
    const MIDDLE = Number(/<svg[^>]* viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(anatomySvg(figureWith({}), 'front'))?.[1]) / 2;
    const once = (found: readonly string[]): string[] => [...new Set(found)].sort();

    test('is drawn on the leg of that side alone', () => {
      expect(once(seen(figureWith({ engaged: ['quadricepsL'] })))).toEqual(['quadricepsL engaged right']);
      expect(once(seen(figureWith({ stretched: ['quadricepsR'] })))).toEqual(['quadricepsR stretched left']);
    });

    test('can work on one side and be stretched on the other', () => {
      const split = ['quadricepsL engaged right', 'quadricepsR stretched left'];
      expect(once(seen(figureWith({ engaged: ['quadricepsL'], stretched: ['quadricepsR'] })))).toEqual(split);
      expect(once(seen(figureWith({ engaged: ['quadricepsL'], stretched: ['quadriceps'] })))).toEqual(['quadricepsL engaged right', 'quadricepsL stretched right', 'quadricepsR stretched left']);
    });

    test('works on both sides when it works as a whole and is stretched on one, and has stripes there', () => {
      expect(once(seen(figureWith({ engaged: ['quadriceps'], stretched: ['quadricepsL'] }))))
        .toEqual(['quadricepsL engaged right', 'quadricepsL stretched right', 'quadricepsR engaged left']);
    });

    test('goes to the other leg in the mirrored pose', () => {
      expect(once(seen(mirrorPose(figureWith({ engaged: ['quadricepsL'] }))))).toEqual(['quadricepsR engaged left']);
    });
  });

  test('one that does neither is not drawn', () => {
    expect(drawnIn(anatomySvg(figureWith({}), 'front')).size).toBe(0);
  });

  test('on paper the stripes stay apart: at the size of a printed sheet each is at least 0.25 mm, and so is the ground between them', () => {
    // The scale of the sheets in style-print.test.ts.
    const MM_PER_STATURE = 27.4;
    for (const style of STYLE_IDS) expect(STYLES[style].muscles.stripe * MM_PER_STATURE, style).toBeGreaterThanOrEqual(0.25);
  });
});

test('no patch is cut where a limb is opened at its joint: down the middle of the thigh muscle there is one piece of tone', () => {
  const pose = figureWith({ engaged: ['quadriceps'] });
  const svg = anatomySvg(pose, 'front', { width: 1000, height: 1000 });
  const { data, width } = PNG.sync.read(renderPng(svg));
  const tone = parseInt(STYLES.anatomy.muscles.engaged.slice(1, 3), 16);
  const outline = [...svg.matchAll(/<path data-muscle="quadriceps"[^>]* d="([^"]+)"/g)].flatMap(([, d = '']) => pathContours(d).flat());
  const right = outline.filter(([x]) => x < 500);
  const x = Math.round((Math.min(...right.map((p) => p[0])) + Math.max(...right.map((p) => p[0]))) / 2);
  const isTone = Array.from({ length: 1000 }, (_, y) => data[(y * width + x) * 4] === tone);
  expect(isTone.filter((is, y) => is && !isTone[y - 1])).toHaveLength(1);
});

describe('which styles show muscles', () => {
  const pose = bundledLibrary().poses.get('virabhadrasana-b') as PoseSpec;

  test.each(STYLE_IDS)('%s: as its tokens say, and always when asked', (style) => {
    expect(renderSvg(pose, { style }).includes('data-muscle=')).toBe(STYLES[style].muscles.show);
    expect(drawnIn(renderSvg(pose, { style, muscles: true }))).toContain('quadriceps');
    expect(renderSvg(pose, { style, muscles: false })).not.toContain('data-muscle=');
  });
});

describe.each(['own', 'front', 'back', 'top'] as const)('the stretched muscles of every pose from %s', (view) => {
  const isInside = ([x, y]: Point, ring: readonly Point[]): boolean => ring.reduce((is, [ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length] ?? [ax, ay];
    return (ay > y) !== (by > y) && x < ax + ((y - ay) / (by - ay)) * (bx - ax) ? !is : is;
  }, false);

  test('read as stripes, and no muscle drawn later cuts them into crumbs', async () => {
    const faultsIn = (pose: PoseSpec): string[] => {
      const svg = view === 'own' ? renderSvg(pose, { style: 'anatomy' }) : anatomySvg(pose, view);
      const drawn = [...svg.matchAll(/<path data-muscle="(\w+)" data-muscle-state="(\w+)"[^>]* d="([^"]+)"/g)]
        .map(([, id = '', state, d = '']) => ({ id, state, rings: pathContours(d) }));
      return drawn.flatMap(({ id, state, rings }, i) => {
        if (state !== 'stretched') return [];
        const later = drawn.slice(i + 1).filter((other) => other.state === 'engaged').flatMap((other) => other.rings);
        const isCut = rings.flat().some((corner) => later.some((ring) => isInside(corner, ring)));
        return rings.length < 2 || isCut ? [`${pose.id} ${id}`] : [];
      });
    };
    const faults: string[] = [];
    for (const pose of poses) {
      faults.push(...faultsIn(pose));
      await breathe();
    }
    expect(faults).toEqual([]);
  });
});

describe.each(['front', 'back'] as const)('a body that is its own mirror image from the %s', (view) => {
  /** How far from its own mirror image a body is, in statures. */
  const skewOf = (pose: PoseSpec): number => {
    const { bones } = solvePose(pose);
    const other = (id: string): BoneId => id.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as BoneId;
    return Math.max(...Object.entries(bones).flatMap(([id, { start, end }]) => {
      const twin = bones[other(id)];
      return [[start, twin.start], [end, twin.end]].flatMap(([a = start, b = start]) => [Math.abs(a[0] + b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])]);
    }));
  };

  const isEven = (pose: PoseSpec): boolean => skewOf(pose) < 1e-6;

  test('is what many asanas have', () => {
    expect([...bundledLibrary().poses.values()].filter(isEven).length).toBeGreaterThan(50);
  });

  test('has each muscle on both sides or on neither', () => {
    const faults = poses.filter(isEven).flatMap((pose) => {
      const svg = anatomySvg(pose, view);
      const middle = Number(/<svg[^>]* viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(svg)?.[1]) / 2;
      const sides = new Map<string, number>();
      for (const [, id = '', d = ''] of svg.matchAll(/<path data-muscle="(\w+?)[LR]?"[^>]* d="([^"]+)"/g)) {
        const across = pathContours(d).flat().map(([x]) => x - middle);
        const centre = across.reduce((sum, x) => sum + x, 0) / across.length;
        // One in the middle of the body has no side.
        const side = Math.abs(centre) < 1 ? 0 : Math.sign(centre);
        sides.set(id, (sides.get(id) ?? 0) + side);
      }
      return [...sides].filter(([, sum]) => sum !== 0).map(([id]) => `${pose.id} ${id}`);
    });
    expect(faults).toEqual([]);
  });
});
