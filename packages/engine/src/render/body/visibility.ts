/**
 * Which stretches of the line round a part are seen.
 *
 * A stretch is hidden where another part lies in front of it, and where it lies inside a part to which its own one is joined:
 * there the skin of the two runs on, and a line would cut an arm off at its elbow. Away from the joint two joined parts are
 * like any others: the shin of a folded knee lies over the thigh, and its line is the crease.
 */
import { lerp, type Vec2 } from '../../core/vec2.js';
import { areApart } from './convex.js';
import { type BodyPart, type Joint, type PartPiece, passageThrough } from './part.js';
import { jointOfPair, type Precedence } from './precedence.js';
import { overlap, type Span, spanInside, spansWhere, withoutSpan } from './spans.js';

/** One edge of the outline of a part, with the depth of the body at its two ends. */
export interface Edge {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly depths: Vec2;
}

/** A part, and everything that may lie over it. */
export interface Scene {
  readonly parts: readonly BodyPart[];
  readonly precedence: Precedence;
  /** Picture units for one stature. */
  readonly unit: number;
  /** The width of a line in picture units. */
  readonly line: number;
}

/** In statures: two outlines this near to each other are one. */
const SAME_OUTLINE = 0.0008;

/**
 * A line that runs beside that of a nearer part, closer than this many line widths, would only make it thicker. Of two limbs in two tones each is seen:
 * the far one goes on until it is under the near one, and does not stop with a step in the middle of a leg.
 */
const BESIDE = 0.4;

/** In statures: the skin has to lie this much in front of a line to hide it at a joint. */
const SKIN = 0.006;

const isWhole = ([from, to]: Span): boolean => from === 0 && to === 1;

/** Where a length along an edge changes from near to far of a joint. */
const reachSpan = ({ from, to }: Edge, { at, reach }: Joint): Span | null => {
  const [x, y] = [from[0] - at[0], from[1] - at[1]];
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const [a, b, c] = [dx * dx + dy * dy, x * dx + y * dy, x * x + y * y - reach * reach];
  const root = b * b - a * c;
  if (a === 0) return c <= 0 ? [0, 1] : null;
  if (root <= 0) return null;
  const span: Span = [Math.max((-b - Math.sqrt(root)) / a, 0), Math.min((-b + Math.sqrt(root)) / a, 1)];
  return span[0] < span[1] ? span : null;
};

/** Steps in which an edge is looked at near a joint, for the side of a limb. The round end is made of shorter edges. */
const STEPS = 6;

/** Where the skin of a part that is joined to this one lies in front of an edge near their joint. */
const underSkin = (edge: Edge, near: Span, over: BodyPart, scene: Scene): Span[] => {
  const isUnder = (share: number): boolean => {
    const [x, y] = lerp(edge.from, edge.to, share);
    const passage = passageThrough(over, x, y);
    return passage !== null && passage[0] - (edge.depths[0] + (edge.depths[1] - edge.depths[0]) * share) > SKIN * scene.unit;
  };
  const length = Math.sqrt((edge.to[0] - edge.from[0]) ** 2 + (edge.to[1] - edge.from[1]) ** 2) * (near[1] - near[0]);
  return spansWhere(isUnder, near, length > 0.01 * scene.unit ? STEPS : 1);
};

/** What is seen of an edge, and where it lies over a part it is joined to. */
export interface Seen {
  readonly visible: readonly Span[];
  readonly creases: readonly Span[];
}

/** Whether a place lies in a part that is moved outward by `margin`. */
export const isInside = ({ pieces }: BodyPart, place: Vec2, margin: number): boolean => pieces.some((piece) => spanInside({ from: place, to: place }, piece, margin) !== null);

/** Whether the line of a part is hidden at a place where it runs: something lies over it, or a part it is joined to goes on there. */
const isLineHidden = (part: BodyPart, beside: BodyPart, place: Vec2, { parts, precedence, unit }: Scene): boolean =>
  parts.some((other) => other.id !== part.id && other.id !== beside.id && isInside(other, place, SAME_OUTLINE * unit)
    && (jointOfPair(part, other) !== null || precedence(other, part) > 0));

/** Stretches along the line of another part, without those where that line is hidden: there this one has to be drawn. */
const wherePartIsLined = (spans: readonly Span[], edge: Edge, { own, over }: { readonly own: BodyPart; readonly over: BodyPart }, scene: Scene): Span[] =>
  spans.filter(([from, to]) => !isLineHidden(over, own, lerp(edge.from, edge.to, (from + to) / 2), scene));

/** Two parts that are joined, and which of them has the line where their outlines are one. */
interface Joining {
  readonly over: BodyPart;
  readonly joint: Joint;
  /** More than 0 if the edge lies in front of the other part away from the joint. */
  readonly lead: number;
  readonly keepsShared: boolean;
}

const joiningOf = (own: BodyPart, { part: over, joint }: Cover & { readonly joint: Joint }, { precedence }: Scene): Joining => {
  const lead = precedence(own, over);
  const isParent = joint.parent === own.id;
  // The trunk has the line round its shoulders and hips, whatever grows out of them.
  const byLead = joint.parent === 'torso' || lead === 0 ? isParent : lead > 0;
  return { over, joint, lead, keepsShared: byLead };
};

interface Under {
  readonly hidden: readonly Span[];
  readonly inside: readonly Span[];
}

const NOTHING_OVER: Under = { hidden: [], inside: [] };

/** Whether an edge belongs to the round end in which a limb begins. In the trunk that end is never seen. */
const isBehind = ({ from, to }: Edge, { at, way }: Joint): boolean =>
  ((from[0] + to[0]) / 2 - at[0]) * way[0] + ((from[1] + to[1]) / 2 - at[1]) * way[1] < 0;

interface AtJoint {
  readonly joining: Joining;
  readonly scene: Scene;
}

/**
 * Stretches of an arm that lie in the trunk, without those before the face: there the head lies between the two, and the line round the head ends at
 * the shoulder. Without a line of the shoulder it would end in the open.
 */
const withoutFace = (spans: readonly Span[], edge: Edge, own: BodyPart, { joining: { over }, scene: { parts, precedence } }: AtJoint): readonly Span[] => {
  const head = over.id === 'torso' ? parts.find(({ id }) => id === 'head') : undefined;
  if (head === undefined || precedence(head, over) <= 0 || precedence(own, head) <= 0) return spans;
  return head.pieces.map((piece) => spanInside(edge, piece, 0))
    .reduce<readonly Span[]>((left, face) => (face === null ? left : withoutSpan(left, face)), spans);
};

/** What is hidden of an edge where it lies in the other part near the joint. */
const underAtJoint = (edge: Edge, span: Span | null, own: BodyPart, at: AtJoint): readonly Span[] => {
  if (span === null) return [];
  const { joining: { over, joint }, scene } = at;
  const isRoot = own.id === 'torso' && over.id !== 'head';
  const isBeginning = joint.parent === over.id && over.id === 'torso' && isBehind(edge, joint);
  if (isBeginning) return withoutFace([span], edge, own, at);
  return isRoot ? [span] : underSkin(edge, span, over, scene);
};

/** An edge over one piece of a part that its own one is joined to. */
const underPiece = (edge: Edge, own: BodyPart, piece: PartPiece, { joining, scene }: AtJoint): Under => {
  const { over, joint, lead, keepsShared } = joining;
  const margin = SAME_OUTLINE * scene.unit;
  const inside = spanInside(edge, piece, -margin);
  const touching = keepsShared || (inside !== null && isWhole(inside)) ? inside : spanInside(edge, piece, margin);
  if (touching === null) return NOTHING_OVER;
  const shared = wherePartIsLined(inside === null ? [touching] : withoutSpan([touching], inside), edge, { own, over }, scene);
  if (lead < 0) return { hidden: inside === null ? shared : [inside, ...shared], inside: [] };
  const near = reachSpan(edge, joint);
  return {
    hidden: [...shared.map((span) => overlap(span, near)).filter((span) => span !== null), ...underAtJoint(edge, overlap(inside, near), own, { joining, scene })],
    inside: inside === null ? [] : withoutFace([inside], edge, own, { joining, scene }),
  };
};

const underJoined = (edge: Edge, own: BodyPart, cover: Cover & { readonly joint: Joint }, scene: Scene): Under => {
  const joining = joiningOf(own, cover, scene);
  const all = cover.part.pieces.map((piece) => underPiece(edge, own, piece, { joining, scene })).filter((under) => under !== NOTHING_OVER);
  return all.length === 0 ? NOTHING_OVER : { hidden: all.flatMap(({ hidden }) => hidden), inside: all.flatMap(({ inside }) => inside) };
};

const isNear = (piece: PartPiece, other: PartPiece): boolean => !areApart(piece.box, other.box);

/** The parts that may hide something of this piece, each with its pieces near it. */
export interface Cover {
  readonly part: BodyPart;
  readonly joint: Joint | null;
}

export const coversOf = (own: BodyPart, piece: PartPiece, { parts, precedence }: Scene): Cover[] =>
  parts.flatMap((part): Cover[] => {
    if (part.id === own.id) return [];
    const pieces = part.pieces.filter((other) => isNear(piece, other));
    if (pieces.length === 0) return [];
    const joint = jointOfPair(own, part);
    return joint === null && precedence(own, part) >= 0 ? [] : [{ part: { ...part, pieces }, joint }];
  });

/** A limb of each side. The trunk belongs to both: the thigh and the trunk share their skin at the hip. */
const areTwoSides = (a: BodyPart, b: BodyPart): boolean => a.id !== 'torso' && b.id !== 'torso' && a.side !== b.side;

/** What a part in front hides of an edge: what lies in it, and what runs along its line. */
const hiddenBehind = (edge: Edge, own: BodyPart, over: BodyPart, scene: Scene): Span[] =>
  over.pieces.flatMap((piece): Span[] => {
    const inside = spanInside(edge, piece, 0);
    if (inside !== null && isWhole(inside)) return [inside];
    const wide = spanInside(edge, piece, areTwoSides(own, over) ? 0 : BESIDE * scene.line);
    if (wide === null) return [];
    const beside = wherePartIsLined(inside === null ? [wide] : withoutSpan([wide], inside), edge, { own, over }, scene);
    return inside === null ? beside : [inside, ...beside];
  });

interface Looking {
  readonly covers: readonly Cover[];
  /** The stretches of the edge that lie on the outside of its own part. */
  readonly outside: readonly Span[];
  readonly scene: Scene;
}

/** What is seen of one edge of a part. */
export const seenOf = (edge: Edge, own: BodyPart, { covers, outside, scene }: Looking): Seen => {
  let visible: readonly Span[] = outside;
  const creases: Span[] = [];
  for (const { part, joint } of covers) {
    if (visible.length === 0) break;
    if (joint === null) {
      for (const span of hiddenBehind(edge, own, part, scene)) visible = withoutSpan(visible, span);
      continue;
    }
    const { hidden, inside } = underJoined(edge, own, { part, joint }, scene);
    for (const span of hidden) visible = withoutSpan(visible, span);
    creases.push(...inside);
  }
  return { visible, creases };
};

