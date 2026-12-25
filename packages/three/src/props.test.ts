import { describe, expect, test } from 'vitest';
import { Box3, Group, Vector3, type Object3D } from 'three';
import {
  completePose, defaultProp, isFlat, jsonSchema, parsePose, solvePose,
  type Primitive, type Prop, type PropType,
} from '@franzenzenhofer/asanakit-engine';
import { exportGltf } from './node/index.js';
import { buildPropMeshes, primitiveMesh } from './props.js';
import { buildFigureScene } from './scene.js';

const SKELETON = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' }));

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

  test.each(TYPES)('%s has a mesh in the exported file, unless it is still flat', async (type) => {
    const prop = defaultProp(type);
    const meshes = await exportedMeshes([prop], `prop:${type}`);
    if (isFlat(prop)) expect(meshes).toBe(0);
    else expect(meshes).toBeGreaterThan(0);
  });

  test('the scene of the viewer carries the props', () => {
    const scene = buildFigureScene(SKELETON, { props: propsOf('{ type: mat, yaw: 90 }') });
    expect(scene.children.map((child) => child.name)).toContain('prop:mat');
  });

  test('a turned mat lies along x, with its top where the file says', () => {
    const [mat] = buildPropMeshes(propsOf('{ type: mat, yaw: 90, y: 0.1, thickness: 0.05 }'), SKELETON);
    const slab = mat?.children[0] ?? new Group();
    const [x, y, z] = sizeOf(slab);
    expect([x, y, z]).toEqual([expect.closeTo(1.35, 6), expect.closeTo(0.05, 6), expect.closeTo(0.38, 6)]);
    expect(new Box3().setFromObject(slab, true).max.y).toBeCloseTo(0.1, 6);
  });

  test('a block stands at its landmark with its own measures', () => {
    const [block] = buildPropMeshes(propsOf('{ type: block, at: wristL, width: 0.18, height: 0.06 }'), SKELETON);
    const box = new Box3().setFromObject(block ?? new Group(), true);
    expect(box.getSize(new Vector3()).toArray()).toEqual([
      expect.closeTo(0.18, 6), expect.closeTo(0.06, 6), expect.closeTo(0.12, 6),
    ]);
    const middle = box.getCenter(new Vector3()).toArray();
    SKELETON.landmarks.wristL.forEach((value, i) => expect(middle[i]).toBeCloseTo(value, 6));
  });
});

describe('a mesh for each kind of shape', () => {
  test('a cylinder is a round body between its two ends, in any direction', () => {
    const cylinder = { kind: 'cylinder', from: [0, 0.1, -1], to: [0, 0.1, 1], radius: 0.1 } as const;
    expect(sizeOf(primitiveMesh(cylinder))).toEqual([expect.closeTo(0.2, 6), expect.closeTo(0.2, 6), expect.closeTo(2, 6)]);
    const box = new Box3().setFromObject(primitiveMesh({ ...cylinder, to: [0, 3.1, -1] }), true);
    expect([box.min.y, box.max.y]).toEqual([expect.closeTo(0.1, 6), expect.closeTo(3.1, 6)]);
  });

  test('a polygon keeps its corners in the world, in any plane', () => {
    const corners = [[1, 0, 0], [1, 2, 0], [1, 2, 3], [1, 0, 3]] as const;
    expect(sizeOf(primitiveMesh({ kind: 'polygon', corners }))).toEqual([0, 2, 3]);
  });

  test('a line is a round cord through its points', () => {
    const cord: Primitive = { kind: 'polyline', points: [[0, 0, 0], [0, 1, 0]], radius: 0.1 };
    const [x, y, z] = sizeOf(primitiveMesh(cord));
    expect(y).toBeCloseTo(1, 6);
    for (const thickness of [x, z]) {
      expect(thickness).toBeGreaterThan(0.17);
      expect(thickness).toBeLessThanOrEqual(0.2 + 1e-6);
    }
  });
});
