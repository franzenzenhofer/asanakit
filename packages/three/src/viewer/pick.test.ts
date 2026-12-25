import { Group, Mesh, OrthographicCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { headFrame, parsePose, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { buildFigureScene } from '../scene.js';
import { pickAt, pickTarget, type ScreenPoint, type View } from './pick.js';

const named = (name: string): Mesh => {
  const mesh = new Mesh();
  mesh.name = name;
  return mesh;
};

describe('what an object of the scene stands for', () => {
  test('a joint is a handle on the bone that ends there', () => {
    expect(pickTarget(named('joint:kneeL'))).toEqual({ bone: 'thighL', joint: 'kneeL' });
    expect(pickTarget(named('joint:ankleR'))).toEqual({ bone: 'shinR', joint: 'ankleR' });
    expect(pickTarget(named('joint:wristR'))).toEqual({ bone: 'forearmR', joint: 'wristR' });
    expect(pickTarget(named('joint:chest'))).toEqual({ bone: 'thorax', joint: 'chest' });
    expect(pickTarget(named('grab:elbowL'))).toEqual({ bone: 'upperArmL', joint: 'elbowL' });
  });

  test('a joint that ends no bone is not a handle', () => {
    expect(pickTarget(named('joint:hipCenter'))).toBeNull();
  });

  test('a bone is itself, and nothing else can be picked', () => {
    expect(pickTarget(named('bone:thighL'))).toEqual({ bone: 'thighL', joint: null });
    for (const name of ['bone:tail', 'joint:tail', 'prop:mat', '']) expect(pickTarget(named(name)), name).toBeNull();
  });

  test('a part of the head is the head', () => {
    const head = new Group();
    head.name = 'bone:head';
    const nose = named('head:nose');
    head.add(nose);
    expect(pickTarget(nose)).toEqual({ bone: 'head', joint: null });
  });
});

describe('picking in the picture', () => {
  const pose = parsePose('asanakit: 3\nkind: pose\nid: standing\nname: Standing\nprops:\n  - type: mat\n', 'standing.pose.yaml');
  const skeleton = solvePose(pose);
  const figure = buildFigureScene(skeleton, { handles: true, props: pose.props });
  figure.updateMatrixWorld(true);
  // 400 by 400 pixels show 2 by 2 units from the front, from half a unit below the ground.
  const camera = new OrthographicCamera(-1, 1, 1.5, -0.5, 0.1, 10);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  const view: View = { rect: { left: 10, top: 20, width: 400, height: 400 }, camera, figure };
  const onScreen = ([x, y]: Vec3): ScreenPoint => ({ x: 10 + (x + 1) * 200, y: 20 + (1.5 - y) * 200 });

  test('the head can be picked', () => {
    expect(pickAt(onScreen(headFrame(skeleton).centre), view)).toEqual({ bone: 'head', joint: null });
  });

  test('a joint wins over the two bones that meet in it', () => {
    expect(pickAt(onScreen(skeleton.landmarks.kneeL), view)).toEqual({ bone: 'thighL', joint: 'kneeL' });
  });

  test('a finger beside a thin bone still gets it, one far away gets nothing', () => {
    const { start, end } = skeleton.bones.shinR;
    const middle = onScreen(new Vector3(...start).lerp(new Vector3(...end), 0.5).toArray());
    expect(pickAt({ x: middle.x - 15, y: middle.y }, view)).toEqual({ bone: 'shinR', joint: null });
    expect(pickAt({ x: 20, y: 40 }, view)).toBeNull();
  });
});
