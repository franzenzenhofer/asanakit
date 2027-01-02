import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contentHash, mirrorPose, parsePose, STYLE_IDS, STYLES, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { AIR, contentOf, inTurnOf, standIn, togetherOf, type Size } from './frame.js';
import { libraryPoses } from './library.js';
import { figurePicture, lookOf, looksAlongFloor, pictureOf, THINNEST_PEN, type StyledView } from './render.js';

const TOKENS = readFileSync(new URL('../../../../docs/design/tokens.css', import.meta.url), 'utf8');
const token = (name: string): string | undefined => new RegExp(`--${name}: ([^;]+);`).exec(TOKENS)?.[1];

const poses = libraryPoses().map(({ pose }) => pose);
const poseCalled = (id: string): PoseSpec => {
  const pose = poses.find((one) => one.id === id);
  if (pose === undefined) throw new Error(`no pose ${id}`);
  return pose;
};
const warrior = poseCalled('virabhadrasana-b');

/** The places of the design: thumb, sample, tile and stage, on a phone and on a laptop. */
const PLACES: readonly Size[] = [
  { width: 64, height: 64 }, { width: 96, height: 96 }, { width: 171, height: 168 },
  { width: 217, height: 216 }, { width: 358, height: 256 }, { width: 720, height: 520 },
];
const TILE: Size = { width: 171, height: 168 };

type Point = readonly [number, number];

const pointsOf = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);

/** The outlines of the ink of every bone. It is in more than one piece where another part of the body runs in front of it. */
const bonesIn = (svg: string): Map<string, Point[][]> =>
  new Map([...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"/g)].map(([, bone = '', d = '']) =>
    [bone, d.split(/(?=M)/).map(pointsOf)]));

const inkArea = (points: readonly Point[]): number =>
  Math.abs(points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length] ?? [x, y];
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;

const middle = (values: readonly number[]): number => (Math.min(...values) + Math.max(...values)) / 2;

interface Mark {
  readonly at: Point;
  readonly ink: number;
  readonly pieces: number;
}

/** A figure measured in body heights, from the middle of its picture and from its floor. */
const measured = (pose: PoseSpec, size: Size): { readonly scale: number; readonly bones: Map<string, Mark> } => {
  const { scale, floor } = standIn(size, contentOf(pose, {}));
  const bones = [...bonesIn(figurePicture({ pose, style: 'stick' }, size).svg)].map(([bone, pieces]): [string, Mark] => {
    const points = pieces.flat();
    return [bone, {
      at: [(middle(points.map(([x]) => x)) - size.width / 2) / scale, (floor - middle(points.map(([, y]) => y))) / scale],
      ink: pieces.reduce((sum, piece) => sum + inkArea(piece), 0) / scale ** 2,
      pieces: pieces.length,
    }];
  });
  return { scale, bones: new Map(bones) };
};

describe('the picture of a pose', () => {
  it('has the numbers of the design', () => {
    expect(`${AIR}px`).toBe(token('s2'));
    expect(`${THINNEST_PEN}px`).toBe(token('bone-min'));
  });

  it('is the same at 45 and at 300 units, but for a pen that never gets thinner than a line', () => {
    const pen = STYLES.stick.figure.strokeWidth;
    for (const pose of poses) {
      const small = measured(pose, { width: 45, height: 45 });
      const large = measured(pose, { width: 300, height: 300 });
      const thicker = Math.max(pen, THINNEST_PEN / small.scale) / pen;
      expect(new Set(small.bones.keys()), pose.id).toEqual(new Set(large.bones.keys()));
      for (const [bone, { at, ink, pieces }] of small.bones) {
        const there = large.bones.get(bone) as Mark;
        const name = `${pose.id} ${bone}`;
        expect(pieces, name).toBe(there.pieces);
        // A head in the air keeps a line's width of paper under it, so the neck goes up a little with a thicker line.
        expect(Math.hypot(at[0] - there.at[0], at[1] - there.at[1]), name).toBeLessThan(bone === 'neck' ? 0.03 : 0.02);
        // A line grows with the pen, its two round ends with the square of it. A blob has many times the ink.
        // Beside a gap the thicker line takes more away, but never more than a third of a piece.
        // A head on the floor lies higher with a thicker line round it, and the neck bends with it: seen from above it is shorter.
        const left = pieces > 1 || bone === 'neck' ? 2 / 3 : 1;
        expect(ink / there.ink, name).toBeGreaterThan(0.9 * thicker * left);
        expect(ink / there.ink, name).toBeLessThan(1.1 * thicker ** 2);
      }
    }
  });

  it('stays inside its place at every size of the design', () => {
    for (const size of PLACES) {
      for (const pose of poses) {
        const points = [...figurePicture({ pose, style: 'stick' }, size).svg.matchAll(/ d="([^"]+)"/g)].flatMap(([, d = '']) => pointsOf(d));
        const [across, down] = [points.map(([x]) => x), points.map(([, y]) => y)];
        const name = `${pose.id} in ${size.width} x ${size.height}`;
        expect(Math.min(...across, ...down), name).toBeGreaterThan(0);
        expect(Math.max(...across), name).toBeLessThan(size.width);
        expect(Math.max(...down), name).toBeLessThan(size.height);
      }
    }
  });

  it('stands on one line with every other one seen from eye level, and none is larger than one that stands', () => {
    const level = poses.filter(({ camera }) => camera === 'front' || camera === 'side');
    expect(level.length, 'poses seen from eye level').toBeGreaterThan(poses.length / 2);
    for (const size of PLACES) {
      const stands = level.map((pose) => standIn(size, contentOf(pose, {})));
      const floors = stands.map(({ floor }) => floor);
      expect(Math.max(...floors) - Math.min(...floors)).toBeLessThan(0.01);
      const mountain = standIn(size, contentOf(poseCalled('samasthiti'), {}));
      expect(Math.max(...stands.map(({ scale }) => scale))).toBeLessThan(mountain.scale * 1.05);
    }
  });

  it('is lifted when the camera looks down and it goes far below the floor', () => {
    const fromAbove = standIn(TILE, contentOf(warrior, { camera: 'top' }));
    expect(fromAbove.floor).toBeLessThan(standIn(TILE, contentOf(warrior, {})).floor - 10);
  });

  it('keeps the colours of its style, and has the page where the style has paper', () => {
    const { svg } = figurePicture({ pose: warrior, style: 'stick' }, TILE);
    const { stroke, strokeLeft } = STYLES.stick.figure;
    expect(svg).toContain('fill="var(--paper)"');
    expect(svg).toContain(`fill="${stroke}"`);
    expect(svg).not.toContain('fill="#ffffff"');
    expect(svg).toContain(`fill="${strokeLeft}"`);
    for (const style of STYLE_IDS) expect(figurePicture({ pose: warrior, style }, TILE).svg).toContain(STYLES[style].figure.strokeLeft);
  });

  it('needs nothing in a pose that the format does not ask for', () => {
    const bare = parsePose('asanakit: 4\nkind: pose\nid: bare\nname: Bare\n', 'bare.pose.yaml');
    expect(figurePicture({ pose: bare, style: 'stick' }, TILE).svg).toContain('data-bone="spine"');
  });
});

describe('two figures that are compared', () => {
  const squat = poseCalled('malasana');
  const wide = poseCalled('prasarita-padottanasana-a');
  /** The height of the head tells the scale: it is the same head on every body. */
  const headIn = (svg: string): number => {
    const down = pointsOf(/<path[^>]* data-part="head-rim"[^>]* d="([^"]+)"/.exec(svg)?.[1] ?? '').map(([, y]) => y);
    return Math.max(...down) - Math.min(...down);
  };

  it('have one scale, that of the one that needs more room', () => {
    const narrow: Size = { width: 100, height: 168 };
    const alone = [warrior, squat].map((pose) => headIn(figurePicture({ pose, style: 'stick' }, narrow).svg));
    const together = [
      figurePicture({ pose: warrior, style: 'stick' }, narrow, { beside: [{ pose: squat, style: 'stick' }] }), figurePicture({ pose: squat, style: 'stick' }, narrow, { beside: [{ pose: warrior, style: 'stick' }] }),
    ].map(({ svg }) => headIn(svg));
    expect(Number(alone[1]) / Number(alone[0])).toBeGreaterThan(1.1);
    // The heads are tilted a little differently.
    for (const head of together) expect(head / Number(alone[0])).toBeCloseTo(1, 1);
  });

  it('have one floor, also when only one of them reaches below it', () => {
    const [level, below] = [{ width: 1, above: 1, below: 0.1 }, { width: 2, above: 0.5, below: 0.8 }];
    expect(togetherOf([level, below])).toEqual({ width: 2, above: 1, below: 0.8 });
    expect(togetherOf([level])).toEqual(level);
  });

  it('are kept apart from the same figure alone and beside another one', async () => {
    const [view, other, third] = await Promise.all([warrior, squat, wide].map(async (pose) => ({ pose, style: 'stick' as const, hash: await contentHash(pose) })));
    if (view === undefined || other === undefined || third === undefined) throw new Error('three asanas');
    const beside = figurePicture(view, TILE, { beside: [other] });
    expect(figurePicture(view, TILE, { beside: [{ ...other }] })).toBe(beside);
    expect(figurePicture(view, TILE, { inTurnWith: other })).not.toBe(beside);
    expect(figurePicture(view, TILE)).not.toBe(beside);
    expect(figurePicture(view, TILE, { beside: [third] })).not.toBe(beside);
    expect(figurePicture(view, TILE, { beside: [{ pose: squat, style: 'stick' }] })).not.toBe(figurePicture(view, TILE, { beside: [{ pose: squat, style: 'stick' }] }));
  });
});

describe('figures that take turns in one place', () => {
  /** Warrior II with the front arm down, so it is much narrower on one side. */
  const armDown: PoseSpec = {
    ...warrior,
    figure: { ...warrior.figure, aim: { ...warrior.figure.aim, ...Object.fromEntries(['upperArmL', 'forearmL', 'handL'].map((bone) => [bone, { azimuth: 0, elevation: -90 }])) } },
  };
  const wide = { width: 720, height: 520 };
  const partIn = (svg: string, name: string): string | undefined => new RegExp(`data-(?:prop|bone)="${name}"[^>]* d="([^"]+)"`).exec(svg)?.[1];

  it.each(['front', 'left'] as const)('have the ground and every part that is alike at the same place, seen from the %s', (camera) => {
    const [view, other] = [{ pose: warrior, style: 'stick', camera }, { pose: armDown, style: 'stick', camera }] as const;
    const [one, two] = [figurePicture(view, wide, { inTurnWith: other }).svg, figurePicture(other, wide, { inTurnWith: view }).svg];
    for (const part of ['mat', 'footL', 'shinL', 'footR', 'shinR']) {
      const [here, there] = [one, two].map((svg) => pointsOf(partIn(svg, part) ?? '').flat()) as [number[], number[]];
      expect(here.length).toBeGreaterThan(0);
      expect(there.length, part).toBe(here.length);
      // A foot on the floor is held by the whole body, so the last printed digit can be another one.
      expect(Math.max(...here.map((at, i) => Math.abs(at - (there[i] ?? Number.NaN)))), part).toBeLessThan(0.01);
    }
    expect(partIn(two, 'forearmL')).not.toBe(partIn(one, 'forearmL'));
  });

  it('have room for both, from the left end of the one to the right end of the other', () => {
    const [left, right] = [{ width: 2, above: 1, below: 0.1, middle: -1 }, { width: 1, above: 0.5, below: 0.8, middle: 1 }];
    expect(inTurnOf([left, right])).toEqual({ width: 3.5, above: 1, below: 0.8, middle: -0.25 });
    expect(standIn(wide, left).middle).toBe(-1);
  });
});

describe('a picture that is kept', () => {
  it('is the same object for the same content, also when the pose was read again', async () => {
    const hash = await contentHash(warrior);
    const again = structuredClone(warrior);
    expect(figurePicture({ pose: again, style: 'stick', hash }, TILE)).toBe(figurePicture({ pose: warrior, style: 'stick', hash }, TILE));
  });

  it('is another one for another camera, style, side or size', () => {
    const looks = [
      lookOf({ pose: warrior, style: 'stick' }, TILE),
      lookOf({ pose: warrior, style: 'stick', camera: 'back' }, TILE),
      lookOf({ pose: warrior, style: 'stick', camera: { azimuth: 1 } }, TILE),
      lookOf({ pose: warrior, style: 'blueprint' }, TILE),
      lookOf({ pose: warrior, style: 'stick', side: 'left' }, TILE),
      lookOf({ pose: warrior, style: 'stick' }, { ...TILE, width: 172 }),
    ];
    expect(new Set(looks).size).toBe(looks.length);
    expect(lookOf({ pose: warrior, camera: { azimuth: 0 }, style: 'stick', side: 'right' }, TILE)).toBe(looks[0]);
  });

  it('is none for a pose without a hash: that one is being changed', () => {
    expect(figurePicture({ pose: warrior, style: 'stick' }, TILE)).not.toBe(figurePicture({ pose: warrior, style: 'stick' }, TILE));
  });

  it('shows the other side as a sheet does: mirrored', () => {
    const { svg } = figurePicture({ pose: warrior, style: 'stick' }, TILE);
    expect(figurePicture({ pose: warrior, style: 'stick', side: 'right' }, TILE).svg).toBe(svg);
    expect(figurePicture({ pose: warrior, style: 'stick', side: 'left' }, TILE).svg).toBe(figurePicture({ pose: mirrorPose(warrior), style: 'stick' }, TILE).svg);
    expect(figurePicture({ pose: warrior, style: 'stick', side: 'left' }, TILE).svg).not.toBe(svg);
    const turned = { pose: warrior, style: 'stick' as const, camera: { azimuth: 30, elevation: 10 } };
    const other = { pose: mirrorPose(warrior), style: 'stick' as const, camera: { azimuth: -30, elevation: 10 } };
    expect(figurePicture({ ...turned, side: 'left' }, TILE).svg).toBe(figurePicture(other, TILE).svg);
  });
});

it('a figure that stands on the ground of the page has none of its own, and is another picture than the one that has', () => {
  const size = { width: 96, height: 96 };
  const own = figurePicture({ pose: warrior, style: 'stick' }, size).svg;
  const onPage = figurePicture({ pose: warrior, style: 'stick', ground: 'page' }, size).svg;
  expect(own).toContain('data-prop="mat"');
  expect(onPage).not.toContain('data-prop');
  expect(lookOf({ pose: warrior, style: 'stick', ground: 'page' }, size)).not.toBe(lookOf({ pose: warrior, style: 'stick' }, size));
});

it('a figure that is seen from above keeps its mat on the page too, because there the floor is no line', () => {
  const above = { pose: warrior, style: 'stick', ground: 'page', camera: { azimuth: 0, elevation: 30, roll: 0 } } as const;
  expect(looksAlongFloor(above)).toBe(false);
  expect(looksAlongFloor({ pose: warrior })).toBe(true);
  expect(figurePicture(above, { width: 96, height: 96 }).svg).toContain('data-prop="mat"');
});

it('on the line of the page, one that lies on its mat lifts none of the figures beside it', () => {
  const size = { width: 96, height: 96 };
  const [tree, resting] = ['vrksasana', 'savasana'].map((id) => ({ pose: poseCalled(id), style: 'stick', ground: 'page' } as const)) as [StyledView, StyledView];
  const beside = [tree, resting];
  const [standing, lying, alone] = [pictureOf(tree, size, { beside }), pictureOf(resting, size, { beside }), pictureOf(tree, size, {})].map(({ options: { stand } }) => stand);
  expect(standing?.scale).toBe(lying?.scale);
  expect(standing?.floor).toBeCloseTo(alone?.floor ?? Number.NaN, 6);
  expect(lying?.floor).toBeLessThan(standing?.floor ?? 0);
});
