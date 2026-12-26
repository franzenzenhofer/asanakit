/** Read from the finished model files, with every corner of every mesh: what a viewer shows is what is measured here. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { DEFAULT_STYLE_ID, type PoseSpec, solvePose, type Style, STYLES } from '@franzenzenhofer/asanakit-engine';
import { exportGltf } from '@franzenzenhofer/asanakit-three/node';

interface Model {
  readonly nodes: readonly { readonly name?: string; readonly matrix?: readonly number[]; readonly mesh?: number; readonly children?: readonly number[] }[];
  readonly meshes: readonly { readonly primitives: readonly { readonly attributes: { readonly POSITION: number } }[] }[];
  readonly accessors: readonly { readonly min: readonly number[] }[];
}

const DEFAULT = STYLES[DEFAULT_STYLE_ID];
const inStyle = (body: Style['figure']['body']): Style => ({ ...DEFAULT, figure: { ...DEFAULT.figure, body } });

/** The lowest corner of a part. The meshes of the figure are moved and not turned, so their own lowest corner is it. */
const lowestOf = ({ nodes, meshes, accessors }: Model, index: number): number => {
  const node = nodes[index];
  const own = node?.mesh === undefined ? [] : (meshes[node.mesh]?.primitives ?? []).map(({ attributes }) => accessors[attributes.POSITION]?.min[1] ?? NaN);
  const below = (node?.children ?? []).map((child) => lowestOf({ nodes, meshes, accessors }, child));
  return Math.min(...own, ...below) + (node?.matrix?.[13] ?? 0);
};

const lowestPart = async (pose: PoseSpec, style: Style): Promise<readonly [height: number, part: string]> => {
  const model = JSON.parse(await exportGltf(solvePose(pose), { style, props: pose.props })) as Model;
  const parts = model.nodes.flatMap(({ name = '' }, i) => (name.startsWith('bone:') ? [[lowestOf(model, i), name] as const] : []));
  return parts.reduce((lowest, part) => (part[0] < lowest[0] ? part : lowest));
};

const MAT_TOP = 0;

/**
 * The lowest joint of a figure is on the floor. Where that is a toe, the line of the foot ends beside it, at the outer toes,
 * which are this much higher at most.
 */
const TOES = 0.003;

describe.each([['lines', inStyle('line')], ['a filled body', inStyle('solid')]] as const)('as %s', (_, style) => {
  test('no figure of the library sinks through its mat, and every one lies on it', async () => {
    const wrong: string[] = [];
    for (const pose of bundledLibrary().poses.values()) {
      const [height, part] = await lowestPart(pose, style);
      if (height < MAT_TOP - 1e-6 || height > MAT_TOP + TOES) wrong.push(`${pose.id}: ${part} at ${height.toFixed(4)}`);
    }
    expect(wrong).toEqual([]);
  }, 60_000);
});
