/**
 * What an annotation consists of, as lines, dots and texts in the camera's view. The picture is measured from these
 * marks and drawn from them, so whatever is drawn has its room.
 */
import { tidyDeg } from '../core/angles.js';
import type { LandmarkId } from '../core/types.js';
import { add, angleOf, dist, fromPolar, len, lerp, normalLeft, scale, sub, type Vec2 } from '../core/vec2.js';
import { interiorAngle3, len3, sub3 } from '../core/vec3.js';
import type { Annotation } from '../format/schema.js';
import { clearSide, outward, type PlacedText, textBeside } from './annotation-text.js';
import type { ViewSkeleton } from './camera.js';
import type { Style } from './styles.js';

/** All points and lengths are in statures. */
export type Mark =
  | { readonly kind: 'line'; readonly from: Vec2; readonly to: Vec2; readonly dashed: boolean }
  | { readonly kind: 'arc'; readonly points: readonly Vec2[] }
  | { readonly kind: 'curve'; readonly from: Vec2; readonly control: Vec2; readonly to: Vec2 }
  | { readonly kind: 'head'; readonly corners: readonly Vec2[] }
  | { readonly kind: 'dot'; readonly at: Vec2; readonly radius: number }
  | { readonly kind: 'text'; readonly text: PlacedText };

/** From where to where a plumb line reaches. */
export interface Upright {
  readonly minY: number;
  readonly maxY: number;
}

/** What the marks are made from. */
export interface MarkedView {
  readonly skeleton: ViewSkeleton;
  readonly style: Style;
  readonly upright: Upright;
}

type Of<Type extends Annotation['type']> = Extract<Annotation, { type: Type }>;

/** Between a mark and its text, in statures. */
const TEXT_GAP = 0.02;
const LEADER_GAP = 0.012;
const DOT_GAP = 0.03;

const LEADER_DOT = 0.008;
const POINT_DOT = 0.012;

const ARC_STEPS = 24;

/** A limb drawn shorter than this share of its length points at the camera: within 12 degrees of its line of sight. */
const POINTS_AT_CAMERA = 0.2;

/** In degrees. A narrower angle has no room for its number between its limbs. */
const NARROW = 45;

/** In degrees. This close to 180 the last digit would decide on which side of a straight limb the arc is. */
const STRAIGHT = 1;

/** The head of an arrow, in widths of its line: its length, half its width, and how far its tip is past the end. */
const HEAD_LENGTH = 5;
const HEAD_HALF = 2.5;
const HEAD_TIP = 1;

const words = (text: string | undefined, at: Vec2, direction: Vec2, { style }: MarkedView): Mark[] =>
  text === undefined ? [] : [{ kind: 'text', text: textBeside(text, at, direction, style) }];

/** Where a limb goes from its joint in the picture, in degrees. A limb that points at the camera goes nowhere. */
const drawnDirection = (joint: LandmarkId, end: LandmarkId, { landmarks, source }: ViewSkeleton): number | null => {
  const seen = sub(landmarks[end], landmarks[joint]);
  const inSpace = len3(sub3(source.landmarks[end], source.landmarks[joint]));
  return inSpace === 0 || len(seen) < POINTS_AT_CAMERA * inSpace ? null : angleOf(seen);
};

/** From one limb to the other: the short way round, or the outer side of the body where the limb is straight. */
const sweepBetween = (first: number, second: number, away: Vec2): number => {
  const short = ((((second - first) % 360) + 540) % 360) - 180;
  if (180 - Math.abs(short) > STRAIGHT) return short;
  const leadsOutward = fromPolar(first + short / 2, 1)[0] * away[0] >= 0;
  return leadsOutward ? short : short - Math.sign(short) * 360;
};

/** The number is the angle in space, whatever the camera makes of it. Without a second limb there is no angle to write at. */
const angleText = (a: Of<'angle'>, { source: { landmarks } }: ViewSkeleton): string | undefined => {
  const angle = interiorAngle3(landmarks[a.from], landmarks[a.at], landmarks[a.to]);
  return angle === null ? undefined : (a.label ?? `${Math.round(tidyDeg(angle))}°`);
};

/**
 * The arc lies in the picture, from the one drawn limb to the other. Where a limb points at the camera there is nothing
 * it could begin at, so the number stands alone, on the far side of the joint from the limb that is seen.
 */
const angleMarks = (a: Of<'angle'>, view: MarkedView): Mark[] => {
  const { skeleton } = view;
  const joint = skeleton.landmarks[a.at];
  const text = angleText(a, skeleton);
  const [first, second] = [drawnDirection(a.at, a.from, skeleton), drawnDirection(a.at, a.to, skeleton)];
  const behind = (direction: Vec2): Mark[] => words(text, add(joint, scale(direction, TEXT_GAP)), direction, view);
  if (first === null || second === null) {
    const seen = first ?? second;
    return behind(seen === null ? outward(joint, skeleton) : fromPolar(seen + 180, 1));
  }
  const sweep = sweepBetween(first, second, outward(joint, skeleton));
  const radius = a.radius * skeleton.scale;
  const points = Array.from({ length: ARC_STEPS + 1 }, (_, i) =>
    add(joint, fromPolar(first + (sweep * i) / ARC_STEPS, radius)));
  const middle = fromPolar(first + sweep / 2, 1);
  const beside = Math.abs(sweep) < NARROW
    ? behind(scale(middle, -1))
    : words(text, add(joint, scale(middle, radius + TEXT_GAP)), middle, view);
  return [{ kind: 'arc', points }, ...beside];
};

const lineMarks = (a: Of<'line'>, view: MarkedView): Mark[] => {
  const { landmarks } = view.skeleton;
  const [from, to] = [landmarks[a.from], landmarks[a.to]];
  const further = scale(sub(to, from), a.extend / Math.max(dist(from, to), 1e-6));
  const middle = lerp(from, to, 0.5);
  const side = clearSide(normalLeft(from, to), middle, view.skeleton);
  return [
    { kind: 'line', from: sub(from, further), to: add(to, further), dashed: a.dashed },
    ...words(a.label, add(middle, scale(side, TEXT_GAP)), side, view),
  ];
};

/** The text hangs down from the upper end of the line, so it does not reach above it. */
const plumbMarks = (a: Of<'plumb'>, view: MarkedView): Mark[] => {
  const { skeleton, style, upright: { minY, maxY } } = view;
  const at = skeleton.landmarks[a.at];
  const [away] = outward(at, skeleton);
  const line: Mark = { kind: 'line', from: [at[0], minY], to: [at[0], maxY], dashed: a.dashed };
  if (a.label === undefined) return [line];
  const text = textBeside(a.label, [at[0] + away * DOT_GAP, maxY], [away, 0], style);
  return [line, { kind: 'text', text: { ...text, at: [text.at[0], maxY - text.block.height / 2] } }];
};

const headMark = (control: Vec2, to: Vec2, width: number): Mark => {
  const forward = scale(sub(to, control), 1 / dist(control, to));
  const tip = add(to, scale(forward, HEAD_TIP * width));
  const base = sub(tip, scale(forward, HEAD_LENGTH * width));
  const aside = scale(normalLeft(control, to), HEAD_HALF * width);
  return { kind: 'head', corners: [add(base, aside), tip, sub(base, aside)] };
};

/** An arrow shorter in the picture than its own head points at the camera or away from it, and is a dot. */
const arrowMarks = (a: Of<'arrow'>, view: MarkedView): Mark[] => {
  const { skeleton, style: { annotation: { strokeWidth } } } = view;
  const [from, to] = [skeleton.landmarks[a.from], skeleton.landmarks[a.to]];
  const [middle, left] = [lerp(from, to, 0.5), normalLeft(from, to)];
  const control = add(middle, scale(left, a.curve));
  const isDot = dist(from, control) + dist(control, to) < HEAD_LENGTH * strokeWidth;
  const side = a.curve === 0 || isDot ? clearSide(left, middle, skeleton) : scale(left, Math.sign(a.curve));
  const text = words(a.label, add(lerp(middle, control, 0.5), scale(side, TEXT_GAP)), side, view);
  if (isDot) return [{ kind: 'dot', at: to, radius: HEAD_HALF * strokeWidth }, ...text];
  return [{ kind: 'curve', from, control, to }, headMark(control, to, strokeWidth), ...text];
};

/** The leader ends at the line of the text that is nearest to its landmark, and the others run on the way it leads. */
const labelMarks = (a: Of<'label'>, view: MarkedView): Mark[] => {
  const at = view.skeleton.landmarks[a.at];
  const end = add(at, a.offset);
  const side: Vec2 = a.offset[0] < 0 ? [-1, 0] : [1, 0];
  const text = textBeside(a.text, add(end, scale(side, LEADER_GAP)), side, view.style);
  const { lines, height } = text.block;
  const furtherLines = height - height / Math.max(lines.length, 1);
  const shift: Vec2 = [0, (Math.sign(a.offset[1]) * furtherLines) / 2];
  return [
    { kind: 'line', from: at, to: end, dashed: false },
    { kind: 'dot', at, radius: LEADER_DOT },
    { kind: 'text', text: { ...text, at: add(text.at, shift) } },
  ];
};

const pointMarks = (a: Of<'point'>, view: MarkedView): Mark[] => {
  const at = view.skeleton.landmarks[a.at];
  const side = outward(at, view.skeleton);
  return [{ kind: 'dot', at, radius: POINT_DOT }, ...words(a.label, add(at, scale(side, DOT_GAP)), side, view)];
};

export const marksOf = (a: Annotation, view: MarkedView): Mark[] => {
  switch (a.type) {
    case 'angle':
      return angleMarks(a, view);
    case 'line':
      return lineMarks(a, view);
    case 'plumb':
      return plumbMarks(a, view);
    case 'arrow':
      return arrowMarks(a, view);
    case 'label':
      return labelMarks(a, view);
    case 'point':
      return pointMarks(a, view);
  }
};
