/**
 * Whether a prop stands between the camera and something else.
 *
 * A flat face divides the room in two. What lies wholly on the far side of a face that is turned away from the camera is
 * behind the prop, and so it is hidden wherever the two meet in the picture. This holds for a mat on the floor, a block
 * under a hand and a wall alike, from every camera. A tube is too thin to divide anything: it hides the lines
 * that it crosses in the picture and that are farther away there.
 */
import { cross3, dot3, normalize3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { boxFaces, cylinderFaces, type Face, type Polygon, type Polyline, type Primitive, type Surface } from '../props/primitives.js';
import type { Segment } from './paint-order.js';

type Project = (point: Vec3) => Vec3;

/** In statures: what stands on a mat or leans on a wall may sink into it by this much, and is still on its side of it. */
const SUNK = 0.003;

/** A face this close to edge-on hides nothing. It is the cosine between its normal and the way to the camera. */
const EDGE_ON = 0.01;

/** A flat sheet has two sides. */
const bothSides = ({ corners }: Polygon): Face[] => {
  const [a, b, c] = corners as readonly [Vec3, Vec3, Vec3];
  const normal = normalize3(cross3(sub3(b, a), sub3(c, a)));
  return [{ normal, corners }, { normal: scale3(normal, -1), corners }];
};

const isBeyond = ({ normal, corners }: Face, lines: readonly Segment[]): boolean => {
  const level = dot3(corners[0] as Vec3, normal);
  const beyond = lines.flat().map((point) => dot3(point, normal) - level);
  return beyond.every((by) => by >= -SUNK) && beyond.some((by) => by > SUNK);
};

const hiddenByFaces = (faces: readonly Face[], project: Project): ((lines: readonly Segment[]) => boolean) => {
  const turnedAway = faces.filter(({ normal }) => project(normal)[2] < -EDGE_ON);
  return (lines) => turnedAway.some((face) => isBeyond(face, lines));
};

const pairs = (points: readonly Vec3[]): Segment[] => points.slice(1).map((point, i) => [points[i] as Vec3, point]);

/** Whether the first line crosses the second one in the picture and is nearer to the camera there. */
const crossesInFront = ([a, b]: Segment, [c, d]: Segment): boolean => {
  const [[ax, ay, az], [bx, by, bz]] = [a, b];
  const [[cx, cy, cz], [dx, dy, dz]] = [c, d];
  const area = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (area === 0) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / area;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / area;
  if (t < 0 || t > 1 || u < 0 || u > 1) return false;
  return az + t * (bz - az) - (cz + u * (dz - cz)) > SUNK;
};

const hiddenByTube = ({ points }: Polyline, project: Project): ((lines: readonly Segment[]) => boolean) => {
  const inView = ([from, to]: Segment): Segment => [project(from), project(to)];
  const tube = pairs(points).map(inView);
  return (lines) => lines.map(inView).some((line) => tube.some((part) => crossesInFront(part, line)));
};

const facesOf = (shape: Primitive): readonly Face[] => {
  if (shape.kind === 'box') return boxFaces(shape);
  return shape.kind === 'cylinder' ? cylinderFaces(shape) : [];
};

/**
 * Tells whether something lies beside this shape: wholly beyond a side of it that the camera sees from its edge. As a line it
 * never meets the shape in the picture, so it can go down before it as well as after it. What lies on top is not beside it.
 */
export const besideOf = (shape: Primitive, project: Project): ((lines: readonly Segment[]) => boolean) => {
  const sides = facesOf(shape).filter((face) => project(face.normal).slice(1).every((part) => Math.abs(part) <= EDGE_ON));
  return (lines) => sides.some((face) => isBeyond(face, lines));
};

/** Tells for anything in the room, given as lines through it, whether this shape hides it from the camera. */
export const hidingOf = (shape: Primitive, project: Project): ((lines: readonly Segment[]) => boolean) => {
  switch (shape.kind) {
    case 'surface':
      // An asana has to be readable from behind its wall too, so the line of a wall goes down first and runs over nobody.
      return () => false;
    case 'polygon':
      return hiddenByFaces(bothSides(shape), project);
    case 'polyline':
      return hiddenByTube(shape, project);
    case 'box':
      return hiddenByFaces(boxFaces(shape), project);
    case 'cylinder':
      return hiddenByFaces(cylinderFaces(shape), project);
  }
};

const around = ({ corners }: Face | Polygon | Surface): Segment[] => pairs([...corners, corners[0] as Vec3]);

/** The edges of a shape, as lines in the room. */
export const edgesOf = (shape: Primitive): Segment[] => {
  switch (shape.kind) {
    case 'polygon':
    case 'surface':
      return around(shape);
    case 'polyline':
      return pairs(shape.points);
    case 'box':
      return boxFaces(shape).flatMap(around);
    case 'cylinder':
      return cylinderFaces(shape).flatMap(around);
  }
};
