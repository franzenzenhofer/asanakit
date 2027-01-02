/**
 * The limbs of a figure hold together. Everything is measured in the finished picture: which way
 * the renderer builds a limb is its own business.
 */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type BoneId,
  type CameraInput,
  renderSvg,
  type PoseSpec,
  type RenderOptions,
  STYLE_IDS,
  type StyleId,
  STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { asItLies, drawnSkeleton } from './drawn-skeleton.js';
import { pathContours, type Point } from './path-points.js';

const library = bundledLibrary();
const SIZE = 1000;

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

const draw = (id: string, options: RenderOptions): string => renderSvg(poseOf(id), { ...options, width: SIZE, height: SIZE });

/** The outlines of one mark. A hand and a foot have several that overlap, every other bone has one. */
type Contours = readonly (readonly Point[])[];

/** Every bone with the points of its path: the outline of a pen mark or of a limb, or the two ends of a ruled line. */
const bonePaths = (svg: string): ReadonlyMap<string, Contours> =>
  new Map(
    [...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"/g)].map(([, bone = '', d = '']) => [
      bone,
      pathContours(d),
    ]),
  );

/** Without the gaps where another part runs in front (gaps.test.ts): here every mark is looked at as a whole. */
const drawWhole = (id: string, options: RenderOptions): string => draw(id, { ...options, styleOverride: { figure: { occlusionGap: 0 } } });

/**
 * The same figure as lines under a ruler, in the place where the style has it: there each bone is its two bare ends, so this
 * says where the joints are. A body has each joint in its own place, as lines with dots on their joints have.
 */
const drawRuled = (id: string, options: RenderOptions & { readonly style: StyleId }): string => {
  const skeleton = drawnSkeleton(poseOf(id), options.style);
  const joints = STYLES[options.style].figure.body === 'line' ? {} : { joints: 'dots', jointRadius: 0 } as const;
  return renderSvg(asItLies(poseOf(id)), {
    ...options, width: SIZE, height: SIZE, skeleton,
    styleOverride: { hand: 0, figure: { body: 'line', occlusionGap: 0, ...joints, ...options.styleOverride?.figure } },
  });
};

const pathOf = (paths: ReadonlyMap<string, Contours>, bone: string): Contours => {
  const contours = paths.get(bone);
  if (contours === undefined || contours.flat().length < 2) throw new Error(`Nothing is drawn for ${bone}`);
  return contours;
};

const lineOf = (paths: ReadonlyMap<string, Contours>, bone: string): readonly [Point, Point] => {
  const [start, end] = pathOf(paths, bone).flat() as [Point, Point];
  return [start, end];
};

/** How often an outline winds around a point. */
const windingAround = (outline: readonly Point[], [x, y]: Point): number =>
  outline.reduce((sum, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length] as Point;
    if (ay <= y === by <= y) return sum;
    const crossing = ax + ((y - ay) / (by - ay)) * (bx - ax);
    return crossing > x ? sum + (by > ay ? 1 : -1) : sum;
  }, 0);

/** Whether ink lies on a point: the outlines wind around it (the fill rule of SVG, nonzero). */
const isInked = (outlines: Contours, point: Point): boolean =>
  outlines.reduce((sum, outline) => sum + windingAround(outline, point), 0) !== 0;

const around = ([x, y]: Point, radius: number): Point[] =>
  Array.from({ length: 12 }, (_, i): Point => {
    const angle = (i / 12) * 2 * Math.PI;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

const distanceToLine = ([x, y]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

const CHAINS: readonly (readonly BoneId[])[] = [
  ['pelvis', 'spine', 'thorax', 'neck'],
  ['clavicleL', 'upperArmL', 'forearmL', 'handL'],
  ['clavicleR', 'upperArmR', 'forearmR', 'handR'],
  ['hipL', 'thighL', 'shinL', 'footL'],
  ['hipR', 'thighR', 'shinR', 'footR'],
];
const TRUNK: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];
/** In a style with a body the trunk is one shape (trunk.test.ts). What is left are the bones of the arms and legs. */
const isDrawnAlone = (style: StyleId, bone: BoneId): boolean => STYLES[style].figure.body === 'line' || !TRUNK.includes(bone);
const JOINTS = CHAINS.flatMap((chain) => chain.slice(1).map((bone, i) => [chain[i] as BoneId, bone] as const));

/** What an arm or a leg grows out of where its collarbone or its hip points at the camera and is not drawn. */
const SPINE_AT: Partial<Record<BoneId, BoneId>> = { clavicleL: 'thorax', clavicleR: 'thorax', hipL: 'pelvis', hipR: 'pelvis' };
/** The bone that is drawn above a joint, and the end of it that is there: the legs are at the beginning of the pelvis. */
const aboveIn = (drawn: ReadonlyMap<string, Contours>, upper: BoneId): { readonly bone: BoneId; readonly end: 0 | 1 } => {
  const spine = SPINE_AT[upper];
  return drawn.has(upper) || spine === undefined ? { bone: upper, end: 1 } : { bone: spine, end: spine === 'pelvis' ? 0 : 1 };
};

/** Straight, folded, sharply bent, twisted, arched. */
const POSES = ['tadasana', 'balasana', 'bakasana', 'marichyasana-c', 'urdhva-dhanurasana', 'padmasana'];
const CAMERAS: readonly CameraInput[] = ['front', 'side', 'back', 'top', { azimuth: 40, elevation: 25 }];

/** What a collarbone or a hip carries. Where it is too short for a line, they begin at the spine instead (`line-joints.ts`). */
const CARRIED = CHAINS.filter(([girdle]) => girdle !== undefined && SPINE_AT[girdle] !== undefined);

/**
 * The bare lines of the figure that was drawn. A ruled line is as wide as the style says and one of a hand is thinner, so a collarbone or a hip
 * can be long enough for the hand and too short for the ruler. Such a limb is taken from the figure with dots, which has every line.
 */
const ruledLike = (drawn: ReadonlyMap<string, Contours>, id: string, options: RenderOptions & { readonly style: StyleId }): ReadonlyMap<string, Contours> => {
  const ruled = bonePaths(drawRuled(id, options));
  const lost = CARRIED.filter(([girdle = '']) => drawn.has(girdle) && !ruled.has(girdle)).flat();
  const whole = lost.length === 0 ? ruled : bonePaths(drawRuled(id, { ...options, styleOverride: { figure: { joints: 'dots', jointRadius: 0 } } }));
  return new Map([...ruled, ...lost.map((bone) => [bone, pathOf(whole, bone)] as const)]);
};

/** The width of the pen in a figure under a ruler, where every bone carries it as an attribute. */
const penWidth = (svg: string): number => {
  const width = /<path data-bone="[^>]* stroke-width="([\d.]+)"/.exec(svg)?.[1];
  if (width === undefined) throw new Error('No ruled bone in the picture');
  return Number(width);
};

/** What the figures are measured by, in the units of the picture: the pen of a line figure, or the width of a body at its joints. */
const widthOf = (style: StyleId, ruledSvg: string): number => {
  const { body, strokeWidth } = STYLES[style].figure;
  const pen = penWidth(ruledSvg);
  return body === 'line' ? pen : (pen / strokeWidth) * 0.062;
};

/** An outline has no ink at its joints: body.test.ts looks at those. */
const INKED = STYLE_IDS.filter((style) => STYLES[style].figure.body !== 'outline');

/** Far inside a pen mark, whose half width is about 0.3 of the width a style asks for. */
const OVERLAP = 0.15;

describe.each(INKED)('the limbs in style %s', (style) => {
  const isPen = STYLES[style].hand > 0;
  const joints = JOINTS.filter((bones) => bones.every((bone) => isDrawnAlone(style, bone)));

  test.each(POSES)('the bones of %s meet at every joint, from five cameras', (id) => {
    for (const camera of CAMERAS) {
      const drawn = bonePaths(drawWhole(id, { style, camera }));
      const ruledSvg = drawRuled(id, { style, camera });
      const ruled = ruledLike(drawn, id, { style, camera });
      const radius = widthOf(style, ruledSvg) * OVERLAP;
      const apart = joints.filter(([upper, lower]) => {
        const joint = lineOf(ruled, lower)[0];
        const above = aboveIn(drawn, upper);
        if (!isPen) return String(lineOf(drawn, above.bone)[above.end]) !== String(lineOf(drawn, lower)[0]);
        const outlines = [pathOf(drawn, above.bone), pathOf(drawn, lower)];
        return !outlines.every((outline) => [joint, ...around(joint, radius)].every((p) => isInked(outline, p)));
      });
      expect(apart.map((bones) => bones.join('-')), `${id} from ${JSON.stringify(camera)}`).toEqual([]);
    }
  });

  test.each(POSES)('no mark of %s runs past its bone: a sharp bend has no spike', (id) => {
    for (const camera of CAMERAS) {
      const drawn = bonePaths(drawWhole(id, { style, camera }));
      const ruledSvg = drawRuled(id, { style, camera });
      const ruled = ruledLike(drawn, id, { style, camera });
      for (const bone of CHAINS.flat().filter((id) => isDrawnAlone(style, id) && (drawn.has(id) || SPINE_AT[id] === undefined))) {
        const line = lineOf(ruled, bone);
        const furthest = Math.max(...pathOf(drawn, bone).flat().map((point) => distanceToLine(point, line)));
        // A filled thigh has its side of the arch under the trunk too.
        const most = STYLES[style].figure.body === 'solid' && bone.startsWith('thigh') ? 1.5 : 0.75;
        expect(furthest / widthOf(style, ruledSvg), `${bone} of ${id}`).toBeLessThan(most);
      }
    }
  });
});

const middle = ([[ax, ay], [bx, by]]: readonly [Point, Point]): Point => [(ax + bx) / 2, (ay + by) / 2];

describe('a limb behind the trunk has its full tone, or paper inside an outline, and no darker dot where its bones overlap', () => {
  // From the front the raised arms are behind the trunk, and so far off it that nothing else is near them.
  const RAISED = { id: 'urdhva-hastasana', camera: 'front' } as const;

  test.each(STYLE_IDS)('%s', (style) => {
    const options = { style, camera: RAISED.camera, muscles: false };
    const ruled = bonePaths(drawRuled(RAISED.id, options));
    const picture = PNG.sync.read(renderPng(draw(RAISED.id, options)));
    const colourAt = ([x, y]: Point): string => {
      const at = (Math.round(y) * picture.width + Math.round(x)) * 4;
      return [...picture.data.subarray(at, at + 3)].join(',');
    };
    for (const side of ['L', 'R']) {
      const limb = colourAt(middle(lineOf(ruled, `forearm${side}`)));
      const { background, figure } = STYLES[style];
      const token = figure.body === 'outline' ? background : figure[side === 'L' ? 'strokeLeft' : 'stroke'];
      const full = [1, 3, 5].map((i) => parseInt(token.slice(i, i + 2), 16)).join(',');
      expect(limb, `forearm ${side}`).toBe(full);
      expect(colourAt(lineOf(ruled, `forearm${side}`)[0]), `elbow ${side}`).toBe(limb);
      expect(colourAt(lineOf(ruled, `hand${side}`)[0]), `wrist ${side}`).toBe(limb);
    }
  });
});
