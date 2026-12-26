import { describe, expect, test } from 'vitest';
import { Box3, FrontSide, Group, LineSegments, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import {
  completePose, DEFAULT_STYLE_ID, defaultProp, jsonSchema, parsePose, solvePose, STYLES,
  propShapes, type Primitive, type Prop, type PropType,
} from '@franzenzenhofer/asanakit-engine';
import { exportGltf } from './node/index.js';
import { buildPropMeshes, primitiveMesh } from './props.js';
import { buildFigureScene } from './scene.js';

const SKELETON = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' }));

/** How props look in the default style. */
const LOOK = STYLES[DEFAULT_STYLE_ID].props;

/** The prop types as the published schema of a whole pose, its first choice, lists them, so a new one is tested without being listed here. */
const TYPES = (
  jsonSchema('pose') as {
    anyOf: [{ properties: { props: { items: { oneOf: { properties: { type: { const: PropType } } }[] } } } }];
  }
).anyOf[0].properties.props.items.oneOf.map((option) => option.properties.type.const);

const propsOf = (yaml: string): readonly Prop[] =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nprops:\n  - ${yaml}\n`, 't.pose.yaml').props;

interface Gltf {
  readonly nodes: readonly { readonly name?: string; readonly mesh?: number; readonly children?: readonly number[] }[];
}

/** The nodes with a mesh under the node of a prop, in the exported file. */
const exportedMeshes = async (props: readonly Prop[], name: string): Promise<number> => {
  const { nodes } = JSON.parse(await exportGltf(SKELETON, { props })) as Gltf;
  const children = nodes.find((node) => node.name === name)?.children ?? [];
  return children.filter((child) => nodes[child]?.mesh !== undefined).length;
};

const sizeOf = (object: Object3D): number[] => {
  object.updateWorldMatrix(true, true);
  return new Box3().setFromObject(object, true).getSize(new Vector3()).toArray();
};

describe('props in every 3D output', () => {
  test('the schema lists prop types', () => {
    expect(TYPES).toContain('mat');
    expect(TYPES).toContain('block');
  });

  test.each(TYPES)('%s has a mesh in the exported file', async (type) => {
    expect(await exportedMeshes([defaultProp(type)], `prop:${type}`)).toBeGreaterThan(0);
  });

  test('the scene of the viewer carries the props', () => {
    const scene = buildFigureScene(SKELETON, { props: propsOf('{ type: mat, yaw: 90 }') });
    expect(scene.children.map((child) => child.name)).toContain('prop:mat');
  });

  test('a turned mat lies along x, with its top where the file says', () => {
    const [mat] = buildPropMeshes(propsOf('{ type: mat, yaw: 90, y: 0.1, thickness: 0.05 }'), SKELETON, LOOK);
    const slab = mat?.children[0] ?? new Group();
    const [x, y, z] = sizeOf(slab);
    expect([x, y, z]).toEqual([expect.closeTo(1.35, 6), expect.closeTo(0.05, 6), expect.closeTo(0.38, 6)]);
    expect(new Box3().setFromObject(slab, true).max.y).toBeCloseTo(0.1, 6);
  });

  test('a block has its own measures, and its top at the landmark it bears', () => {
    const [block] = buildPropMeshes(propsOf('{ type: block, at: wristL, width: 0.18, height: 0.06 }'), SKELETON, LOOK);
    const box = new Box3().setFromObject(block ?? new Group(), true);
    expect(box.getSize(new Vector3()).toArray()).toEqual([
      expect.closeTo(0.18, 6), expect.closeTo(0.06, 6), expect.closeTo(0.12, 6),
    ]);
    const [x, , z] = box.getCenter(new Vector3()).toArray();
    [x, box.max.y, z].forEach((value, i) => expect(value).toBeCloseTo(SKELETON.landmarks.wristL[i] ?? NaN, 6));
  });

  test.each(['{ type: strap, from: wristL, to: toeR, sag: 0.3 }', '{ type: wall, at: [0.2, -0.4], yaw: 30 }', '{ type: ground, width: 2 }'])(
    'the 3D model has the prop where the picture has it: %s', (yaml) => {
      const props = propsOf(yaml);
      const [group] = buildPropMeshes(props, SKELETON, LOOK);
      const [drawn] = propShapes(props[0] as Prop, SKELETON).drawn;
      const points = drawn?.kind === 'polyline' ? drawn.points : drawn?.kind === 'surface' ? drawn.corners : [];
      const seen = new Box3().setFromPoints(points.map((point) => new Vector3(...point)));
      const built = new Box3().setFromObject(group ?? new Group(), true);
      // The cord of a strap is as thick as its radius, and the ground lies a hair under a mat.
      const hair = drawn?.kind === 'polyline' ? drawn.radius + 0.001 : 0.001;
      expect(points.length).toBeGreaterThan(3);
      for (const [a, b] of [[seen.min, built.min], [seen.max, built.max]] as const) {
        for (const axis of ['x', 'y', 'z'] as const) expect(Math.abs(a[axis] - b[axis])).toBeLessThanOrEqual(hair);
      }
    });

  test('a wall is seen from its face alone, so from behind it does not cover the figure', () => {
    const [wall] = buildPropMeshes(propsOf('{ type: wall, yaw: 90 }'), SKELETON, LOOK);
    const mesh = wall?.children[0] as Mesh;
    expect((mesh.material as MeshStandardMaterial).side).toBe(FrontSide);
    const { normal } = mesh.geometry.attributes;
    expect([normal?.getX(0), normal?.getY(0), normal?.getZ(0)]).toEqual([expect.closeTo(1, 6), expect.closeTo(0, 6), expect.closeTo(0, 6)]);
  });
});

describe('props have the colours of the style', () => {
  const look = { fill: '#123456', stroke: '#654321', strokeWidth: 0.01 };
  const { fill, stroke } = look;
  const hex = (object: Object3D | undefined): string =>
    `#${(object as Mesh<never, MeshStandardMaterial | MeshBasicMaterial>).material.color.getHexString()}`;

  test.each([
    ['{ type: mat }', 12], ['{ type: block, at: wristL }', 12], ['{ type: bolster }', 64], ['{ type: wall }', 4],
  ])('%s has the faces of its paper and its edges as lines, and no line where it is round', (yaml, edges) => {
    const mesh = buildPropMeshes(propsOf(yaml), SKELETON, look)[0]?.children[0];
    const lines = mesh?.children[0];
    expect(hex(mesh)).toBe(fill);
    expect(lines).toBeInstanceOf(LineSegments);
    expect(hex(lines)).toBe(stroke);
    expect(((lines as LineSegments).geometry.attributes['position']?.count ?? 0) / 2).toBe(edges);
  });

  test('a round body has a line along its sides too, half as thick to each side as on paper', () => {
    const leg = primitiveMesh({ kind: 'cylinder', from: [0, 0, 0], to: [0, 1, 0], radius: 0.02 }, look);
    const [edges, rim] = leg.children as [Object3D, Mesh];
    expect(edges).toBeInstanceOf(LineSegments);
    expect(hex(rim)).toBe(stroke);
    expect(sizeOf(rim)).toEqual([expect.closeTo(0.05, 6), expect.closeTo(1.01, 6), expect.closeTo(0.05, 6)]);
    // Its faces look inwards, so it is seen beside the body and never in front of it.
    const { geometry } = rim;
    const [a, b, c] = [0, 1, 2].map((i) => new Vector3().fromBufferAttribute(geometry.getAttribute('position'), geometry.getIndex()?.getX(i) ?? 0)) as [Vector3, Vector3, Vector3];
    const outward = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().setY(0));
    expect(outward).toBeLessThan(0);
  });

  test('a strap is a line, so it has the colour of one', () => {
    const [strap] = buildPropMeshes(propsOf('{ type: strap, from: wristL, to: toeR }'), SKELETON, look);
    expect(hex(strap?.children[0])).toBe(stroke);
  });
});

describe('a mesh for each kind of shape', () => {
  test('a cylinder is a round body between its two ends, in any direction', () => {
    const cylinder = { kind: 'cylinder', from: [0, 0.1, -1], to: [0, 0.1, 1], radius: 0.1 } as const;
    const body = (shape: Primitive): Object3D => primitiveMesh(shape, LOOK).clear();
    expect(sizeOf(body(cylinder))).toEqual([expect.closeTo(0.2, 6), expect.closeTo(0.2, 6), expect.closeTo(2, 6)]);
    const box = new Box3().setFromObject(body({ ...cylinder, to: [0, 3.1, -1] }), true);
    expect([box.min.y, box.max.y]).toEqual([expect.closeTo(0.1, 6), expect.closeTo(3.1, 6)]);
  });

  test('a polygon keeps its corners in the world, in any plane', () => {
    const corners = [[1, 0, 0], [1, 2, 0], [1, 2, 3], [1, 0, 3]] as const;
    expect(sizeOf(primitiveMesh({ kind: 'polygon', corners }, LOOK))).toEqual([0, 2, 3]);
  });

  test('a line is a round cord through its points', () => {
    const cord: Primitive = { kind: 'polyline', points: [[0, 0, 0], [0, 1, 0]], radius: 0.1 };
    const [x, y, z] = sizeOf(primitiveMesh(cord, LOOK));
    expect(y).toBeCloseTo(1, 6);
    for (const thickness of [x, z]) {
      expect(thickness).toBeGreaterThan(0.17);
      expect(thickness).toBeLessThanOrEqual(0.2 + 1e-6);
    }
  });
});
