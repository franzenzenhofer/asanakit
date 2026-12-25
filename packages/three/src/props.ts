/**
 * Prop meshes for the three.js scene, in the viewer and in an exported model. The engine says of which world-space
 * shapes a prop consists, the same that a picture is drawn from; here each kind of shape becomes a mesh. Nothing in
 * this file knows what a mat or a block is.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3,
  type MeshStandardMaterialParameters,
} from 'three';
import {
  propShapes,
  type Box, type Cylinder, type Polygon, type Polyline, type Primitive, type Prop, type Skeleton, type Surface, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

/** The top of a box is lighter than its sides, so one sees which way is up even from a low camera. */
const TOP_COLOR = '#b8ccd8';
const SIDE_COLOR = '#6d8494';
/** Marks and cords, which have to stand out against the top of a box. */
const LINE_COLOR = '#5a7080';

/** The floor and a wall, light enough that the figure stands out against them. */
const SURFACE_COLOR = '#dfe7ec';

/** Fixed tessellation, so the same cord always exports identical bytes. */
const CORD_SEGMENTS = { perPoint: 6, round: 12 } as const;
const CYLINDER_SEGMENTS = 32;

/** The axis of a cylinder of three.js before it is turned. */
const UP = new Vector3(0, 1, 0);

const material = (color: string, more: MeshStandardMaterialParameters = {}): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...more });

const vectors = (points: readonly Vec3[]): Vector3[] => points.map((point) => new Vector3(...point));

const boxMesh = ({ centre, size, turn }: Box): Mesh => {
  const side = material(SIDE_COLOR);
  // One material for each face, in the order of three.js: +x, -x, +y, -y, +z, -z.
  const mesh = new Mesh(new BoxGeometry(...size), [side, side, material(TOP_COLOR), side, side, side]);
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
const polygonMesh = ({ corners }: Polygon): Mesh => sheetMesh(corners, material(LINE_COLOR, { side: DoubleSide }));

/** three.js shows a triangle from its front alone, so from behind a wall does not cover the figure. */
const surfaceMesh = ({ corners }: Surface): Mesh => sheetMesh(corners, material(SURFACE_COLOR));

const cordMesh = ({ points, radius }: Polyline): Mesh => {
  const curve = new CatmullRomCurve3(vectors(points));
  const steps = points.length * CORD_SEGMENTS.perPoint;
  return new Mesh(new TubeGeometry(curve, steps, radius, CORD_SEGMENTS.round), material(LINE_COLOR));
};

const cylinderMesh = ({ from, to, radius }: Cylinder): Mesh => {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const mesh = new Mesh(new CylinderGeometry(radius, radius, start.distanceTo(end), CYLINDER_SEGMENTS), material(SIDE_COLOR));
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, end.sub(start).normalize());
  return mesh;
};

export const primitiveMesh = (shape: Primitive): Mesh => {
  switch (shape.kind) {
    case 'box':
      return boxMesh(shape);
    case 'polygon':
      return polygonMesh(shape);
    case 'surface':
      return surfaceMesh(shape);
    case 'polyline':
      return cordMesh(shape);
    case 'cylinder':
      return cylinderMesh(shape);
  }
};

const propGroup = (prop: Prop, skeleton: Skeleton): Group => {
  const group = new Group();
  group.name = `prop:${prop.type}`;
  for (const shape of propShapes(prop, skeleton).solid) {
    const mesh = primitiveMesh(shape);
    mesh.name = `${group.name}:${shape.kind}`;
    group.add(mesh);
  }
  return group;
};

export const buildPropMeshes = (props: readonly Prop[], skeleton: Skeleton): Group[] =>
  props.map((prop) => propGroup(prop, skeleton));
