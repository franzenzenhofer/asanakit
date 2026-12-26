/**
 * The line round a body, as a mesh. Round every solid lies a shell as thick as the line, of which only the far side is seen, so
 * it shows along the outline, from everywhere. Where two parts of one body meet, the shell of one runs through the other and
 * would be seen as flecks on the paper. So that part of it is left out: what remains is a shell round both.
 */
import { type BufferGeometry, type Material, type Mesh, SphereGeometry, Vector3 } from 'three';
import { type Ellipsoid, type FigureSolid, type SolidOutline, touchPoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { solidMesh } from './solid-mesh.js';

/**
 * How deep inside another shell a point has to lie to be left out, in thicknesses of the line. On its surface it stays, and the
 * planes of a shell stand a little outside its round.
 */
const DEEP = 0.25;

/** Two parts of the body meet if they have a joint in common, and that is one point up to the last bits of a number. */
const SAME_PLACE = 1e-6;

/** A solid with a line round it, as thick as it is drawn: a shell thicker than that would cut away lines beside it. */
export interface LinedSolid extends FigureSolid {
  readonly outline: SolidOutline;
}

/** A shell by its planes: a point is inside if it is below all of them. */
type Shell = readonly { readonly normal: Vec3; readonly height: number }[];

const pointsOf = (geometry: BufferGeometry, name: 'position' | 'normal'): Vector3[] => {
  const points = geometry.getAttribute(name);
  return Array.from({ length: points.count }, (_, i) => new Vector3().fromBufferAttribute(points, i));
};

const NORMALS: readonly Vec3[] = pointsOf(new SphereGeometry(1, 16, 11), 'position').map((point) => point.normalize().toArray());

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const shellOf = ({ ellipsoids, outline }: LinedSolid): Shell =>
  NORMALS.map((normal) => ({ normal, height: dot(touchPoint(ellipsoids, normal), normal) + outline.thickness * (1 - DEEP) }));

const isInside = (point: Vec3, shell: Shell): boolean => shell.every(({ normal, height }) => dot(point, normal) < height);

const meet = (a: readonly Ellipsoid[], b: readonly Ellipsoid[]): boolean =>
  a.some(({ centre }) => b.some((other) => Math.hypot(...centre.map((value, i) => value - (other.centre[i] ?? 0))) < SAME_PLACE));

/** Parts of the body that are drawn as one, such as the trunk or a hand, and the shells of those that it grows into. */
export type Limbs = ReadonlyMap<string, readonly LinedSolid[]>;

/** For each of the parts, the shells of its other solids and of the parts it has a joint with. */
export const shellsBeside = (limbs: Limbs): ((name: string, solid: LinedSolid) => Shell[]) => {
  const shells = new Map([...limbs.values()].flat().map((solid) => [solid, shellOf(solid)] as const));
  return (name, solid) => {
    const own = (limbs.get(name) ?? []).flatMap(({ ellipsoids }) => ellipsoids);
    const joined = [...limbs].filter(([other, solids]) => other === name || solids.some(({ ellipsoids }) => meet(own, ellipsoids)));
    return joined.flatMap(([, solids]) => solids).filter((other) => other !== solid).map((other) => shells.get(other) as Shell);
  };
};

type Triangle = readonly [number, number, number];

/** Where a flat side of a body meets a round one, a triangle can be folded back. It would be seen from the wrong side, as a splinter. */
const isFolded = ([a, b, c]: Triangle, places: readonly Vector3[], directions: readonly Vector3[]): boolean => {
  const [at, to, on] = [places[a], places[b], places[c]] as [Vector3, Vector3, Vector3];
  const face = to.clone().sub(at).cross(on.clone().sub(at));
  return [a, b, c].reduce((sum, corner) => sum + face.dot(directions[corner] as Vector3), 0) <= 0;
};

/** The line round one solid, without what lies inside the shells beside it. */
export const rimMesh = ({ ellipsoids, outline }: LinedSolid, material: Material, beside: readonly Shell[]): Mesh => {
  const mesh = solidMesh(ellipsoids, material, { margin: outline.thickness, shows: 'inside' });
  const { geometry, position } = mesh;
  const places = pointsOf(geometry, 'position').map((point) => point.add(position));
  const directions = pointsOf(geometry, 'normal');
  const inside = places.map((place) => new Set(beside.filter((shell) => isInside(place.toArray(), shell))));
  // A shell bulges everywhere, so with its three corners in one shell a whole triangle is in it.
  const isHidden = ([a, b, c]: Triangle): boolean =>
    [...(inside[a] ?? [])].some((shell) => inside[b]?.has(shell) === true && inside[c]?.has(shell) === true);
  const index = Array.from(geometry.index?.array ?? []);
  const triangles = index.flatMap((a, i): Triangle[] => (i % 3 === 0 ? [[a, index[i + 1] as number, index[i + 2] as number]] : []));
  geometry.setIndex(triangles.filter((triangle) => !isHidden(triangle) && !isFolded(triangle, places, directions)).flat());
  return mesh;
};
