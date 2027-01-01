/**
 * The part of a patch that is seen. The patch is a net of points on the skin, each in sight or not. Round what is in sight
 * goes a line, and between two points of the net it runs through the exact place at which something begins to hide the skin.
 *
 * This is the walk of the marching squares (https://en.wikipedia.org/wiki/Marching_squares): every mesh of the net gives the
 * outline of its own share, and an edge that two meshes share, each in its own direction, is no edge of the patch.
 */
import type { Vec2 } from '../../core/vec2.js';
import { lerp3, type Vec3 } from '../../core/vec3.js';

/** Rows of points across the patch, all of one length. Null is a row that is turned away from the camera. */
export type Net = readonly (readonly Vec3[] | null)[];

export type IsSeen = (point: Vec3) => boolean;

/** Halvings of the way between two points of the net, until nothing is left of it that could be printed. */
const HALVINGS = 7;

/** A point of the line round the patch, with a name that is the same in every mesh that has it. */
interface Corner {
  readonly name: number;
  readonly at: Vec2;
}

interface Node {
  readonly point: Vec3 | null;
  readonly isIn: boolean;
  readonly name: number;
}

const placeOf = (point: Vec3 | null): Vec2 => (point === null ? [0, 0] : [point[0], point[1]]);

/** Where the sight ends between a point that is seen and one that is not. */
const borderOf = (seen: Vec3, hidden: Vec3, isSeen: IsSeen): Vec3 => {
  let [last, first] = [0, 1];
  for (let i = 0; i < HALVINGS; i += 1) {
    const middle = (last + first) / 2;
    if (isSeen(lerp3(seen, hidden, middle))) last = middle;
    else first = middle;
  }
  return lerp3(seen, hidden, (last + first) / 2);
};

type BorderAt = (seen: Node, hidden: Node) => Corner;

/** Names are this far apart, so that the two edges which begin at a node have names of their own. */
const STEP = 3;

/** Every border is looked for once, because two meshes meet there. */
const bordersOf = (isSeen: IsSeen): BorderAt => {
  const known = new Map<number, Corner>();
  return (seen, hidden) => {
    const name = Math.min(seen.name, hidden.name) + (Math.abs(seen.name - hidden.name) === STEP ? 1 : 2);
    const before = known.get(name);
    if (before !== undefined) return before;
    // A row that is turned away has no place in the picture, so the patch ends at the one before it.
    const isTurnedAway = seen.point === null || hidden.point === null;
    const border = { name, at: placeOf(isTurnedAway ? seen.point : borderOf(seen.point, hidden.point, isSeen)) };
    known.set(name, border);
    return border;
  };
};

/** What is seen of one mesh, in up to two pieces: of two opposite corners each has a piece of its own. */
const shareOf = (mesh: readonly Node[], borderAt: BorderAt): Corner[][] => {
  const at = (i: number): Node => mesh[(i + mesh.length) % mesh.length] as Node;
  const first = mesh.findIndex(({ isIn }, i) => isIn && !at(i - 1).isIn);
  if (first < 0) return at(0).isIn ? [mesh.map(({ name, point }) => ({ name, at: placeOf(point) }))] : [];
  const pieces: Corner[][] = [];
  for (let i = first; i < first + mesh.length; i += 1) {
    const node = at(i);
    if (!node.isIn) continue;
    if (!at(i - 1).isIn) pieces.push([borderAt(node, at(i - 1))]);
    pieces.at(-1)?.push({ name: node.name, at: placeOf(node.point) });
    if (!at(i + 1).isIn) pieces.at(-1)?.push(borderAt(node, at(i + 1)));
  }
  return pieces;
};

/** From the name of a corner to the corners that come after it. */
type Edges = Map<number, Corner[]>;

/** Two edges that run against each other cancel out. */
const addEdge = (edges: Edges, from: Corner, to: Corner): void => {
  const back = edges.get(to.name) ?? [];
  const i = back.findIndex(({ name }) => name === from.name);
  if (i >= 0) back.splice(i, 1);
  else edges.set(from.name, [...(edges.get(from.name) ?? []), to]);
};

const ringFrom = (start: number, edges: Edges): Vec2[] => {
  const ring: Vec2[] = [];
  for (let next = edges.get(start)?.pop(); next !== undefined; next = next.name === start ? undefined : edges.get(next.name)?.pop()) {
    ring.push(next.at);
  }
  return ring;
};

const ringsOf = (edges: Edges): Vec2[][] => {
  const rings: Vec2[][] = [];
  for (const [start, ways] of edges) while (ways.length > 0) rings.push(ringFrom(start, edges));
  return rings;
};

/** The lines round what is seen of a net. Round a hole in it the line runs the other way. */
export const seenRings = (net: Net, isSeen: IsSeen): Vec2[][] => {
  const width = Math.max(...net.map((row) => row?.length ?? 0));
  const nodes = net.map((row, i) => Array.from({ length: width }, (_, j): Node => {
    const point = row?.[j] ?? null;
    return { point, isIn: point !== null && isSeen(point), name: STEP * (i * width + j) };
  }));
  const borderAt = bordersOf(isSeen);
  const edges: Edges = new Map();
  nodes.slice(1).forEach((below, i) => {
    const above = nodes[i] as readonly Node[];
    for (let j = 1; j < width; j += 1) {
      const mesh = [above[j - 1], above[j], below[j], below[j - 1]] as Node[];
      for (const share of shareOf(mesh, borderAt)) share.forEach((corner, k) => addEdge(edges, corner, share[(k + 1) % share.length] as Corner));
    }
  });
  return ringsOf(edges);
};
