import { Group, Mesh, OrthographicCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { aimFromPointer, boneOfMesh, jointOfMesh, landmarkOfMesh } from '../../editor/app/three/pick.js';

const named = (name: string): Mesh => {
  const mesh = new Mesh();
  mesh.name = name;
  return mesh;
};

describe('a joint is a handle on the bone that ends there', () => {
  test('grabbing the knee grabs the thigh - and the shin and foot come along, because they hang off it', () => {
    expect(jointOfMesh(named('joint:kneeL'))).toBe('thighL');
    expect(jointOfMesh(named('joint:ankleR'))).toBe('shinR');
    expect(jointOfMesh(named('joint:elbowL'))).toBe('upperArmL');
    expect(jointOfMesh(named('joint:wristR'))).toBe('forearmR');
    expect(jointOfMesh(named('joint:chest'))).toBe('thorax');
  });

  test('a joint that ends no bone is not a handle', () => {
    expect(jointOfMesh(named('joint:hipCenter'))).toBeNull();
  });

  test('bones and joints are told apart, and nothing else is pickable', () => {
    expect(boneOfMesh(named('bone:thighL'))).toBe('thighL');
    expect(boneOfMesh(named('joint:kneeL'))).toBeNull();
    expect(jointOfMesh(named('bone:thighL'))).toBeNull();
    expect(jointOfMesh(named('prop:mat'))).toBeNull();
    expect(landmarkOfMesh(named('joint:kneeL'))).toBe('kneeL');
  });
});

describe('dragging a bone aims it at the finger', () => {
  // 200 by 200 pixels show 2 by 2 units from the front; the bone swings around the middle.
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  const view = { rect: { left: 0, top: 0, width: 200, height: 200 }, camera, figure: new Group() };
  const middle = { pivot: new Vector3(0, 0, 0), planePoint: new Vector3(0, 0, 0) };

  test('to the side, up and down on the screen', () => {
    expect(aimFromPointer(150, 100, view, middle)).toEqual({ azimuth: 90, elevation: 0 });
    expect(aimFromPointer(50, 50, view, middle)).toEqual({ azimuth: -90, elevation: 45 });
    expect(aimFromPointer(150, 150, view, middle)).toEqual({ azimuth: 90, elevation: -45 });
  });

  test('a finger exactly on the joint the bone swings around says no direction', () => {
    expect(aimFromPointer(100, 100, view, middle)).toBeNull();
  });
});
