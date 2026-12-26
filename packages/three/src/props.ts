/**
 * Prop meshes for the three.js scene, in the viewer and in an exported model. The engine says of which world-space
 * shapes a prop consists, the same that a picture is drawn from; here each kind of shape becomes a mesh. Its faces and its
 * lines have the colours of the style, as on paper. Nothing in this file knows what a mat or a block is.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Group,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3,
  type MeshStandardMaterialParameters,
} from 'three';
import {
  propShapes,
  type Box, type Cylinder, type Polygon, type Polyline, type Primitive, type Prop, type Skeleton, type Style, type Surface, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { turnedRound } from './solid-mesh.js';

/** How a style draws props. */
type PropLook = Pick<Style['props'], 'fill' | 'stroke' | 'strokeWidth'>;

/** Two faces that meet at a sharper angle than this have a line between them. The strips round a cylinder do not. */
const EDGE_DEGREES = 30;

/** Fixed tessellation, so the same cord always exports identical bytes. */
const CORD_SEGMENTS = { perPoint: 6, round: 12 } as const;
const CYLINDER_SEGMENTS = 32;

/** The axis of a cylinder of three.js before it is turned. */
const UP = new Vector3(0, 1, 0);

const material = (color: string, more: MeshStandardMaterialParameters = {}): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...more });

const vectors = (points: readonly Vec3[]): Vector3[] => points.map((point) => new Vector3(...point));

/**
 * The edges of a body as lines. Without them a white mat on a white floor would be nothing. The plain material is one that a
 * glTF file has, for lines too.
 */
const withEdges = (mesh: Mesh, { stroke }: PropLook): Mesh =>
  mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry, EDGE_DEGREES), new MeshBasicMaterial({ color: stroke })));

const boxMesh = ({ centre, size, turn }: Box, { fill }: PropLook): Mesh => {
  const mesh = new Mesh(new BoxGeometry(...size), material(fill));
  mesh.position.set(...centre);
  mesh.quaternion.set(...turn);
  return mesh;
};

/** Triangles that all start at the first corner. */
const sheetMesh = (corners: readonly Vec3[], look: MeshStandardMaterial): Mesh => {
  const geometry = new BufferGeometry().setFromPoints(vectors(corners));
  geometry.setIndex(corners.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
  geometry.computeVertexNormals();
  return new Mesh(geometry, look);
};

/** Seen from both sides, because a flat face has no inside. */
const polygonMesh = ({ corners }: Polygon, { fill }: PropLook): Mesh =>
  sheetMesh(corners, material(fill, { side: DoubleSide }));

/** three.js shows a triangle from its front alone, so from behind a wall does not cover the figure. */
const surfaceMesh = ({ corners }: Surface, { fill }: PropLook): Mesh => sheetMesh(corners, material(fill));

const cordMesh = ({ points, radius }: Polyline, { stroke }: PropLook): Mesh => {
  const curve = new CatmullRomCurve3(vectors(points));
  const steps = points.length * CORD_SEGMENTS.perPoint;
  return new Mesh(new TubeGeometry(curve, steps, radius, CORD_SEGMENTS.round), material(stroke));
};

const cylinderGeometry = (radius: number, length: number): CylinderGeometry =>
  new CylinderGeometry(radius, radius, length, CYLINDER_SEGMENTS);

const cylinderMesh = ({ from, to, radius }: Cylinder, { fill }: PropLook): Mesh => {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const mesh = new Mesh(cylinderGeometry(radius, start.distanceTo(end)), material(fill));
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, end.sub(start).normalize());
  return mesh;
};

/** The line along the sides of a round body, which has no edge there: the same body a little larger, seen from inside. */
const withRim = (mesh: Mesh, { radius, from, to }: Cylinder, { stroke, strokeWidth }: PropLook): Mesh => {
  const length = new Vector3(...from).distanceTo(new Vector3(...to)) + strokeWidth;
  const rim = cylinderGeometry(radius + strokeWidth / 2, length);
  rim.setIndex(turnedRound(Array.from(rim.index?.array ?? [])));
  return mesh.add(new Mesh(rim, new MeshBasicMaterial({ color: stroke })));
};

export const primitiveMesh = (shape: Primitive, look: PropLook): Mesh => {
  switch (shape.kind) {
    case 'box':
      return withEdges(boxMesh(shape, look), look);
    case 'polygon':
      return withEdges(polygonMesh(shape, look), look);
    case 'surface':
      return withEdges(surfaceMesh(shape, look), look);
    case 'polyline':
      return cordMesh(shape, look);
    case 'cylinder':
      return withRim(withEdges(cylinderMesh(shape, look), look), shape, look);
  }
};

const propGroup = (prop: Prop, skeleton: Skeleton, look: PropLook): Group => {
  const group = new Group();
  group.name = `prop:${prop.type}`;
  for (const shape of propShapes(prop, skeleton).solid) {
    const mesh = primitiveMesh(shape, look);
    mesh.name = `${group.name}:${shape.kind}`;
    group.add(mesh);
  }
  return group;
};

export const buildPropMeshes = (props: readonly Prop[], skeleton: Skeleton, look: PropLook): Group[] =>
  props.map((prop) => propGroup(prop, skeleton, look));
