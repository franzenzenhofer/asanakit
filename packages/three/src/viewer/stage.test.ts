import { type BufferGeometry, Color, type Material, Mesh, type MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { BONE_IDS, DEFAULT_STYLE_ID, parsePose, solvePose, type Style, STYLES } from '@franzenzenhofer/asanakit-engine';
import { createStage, type Stage } from './stage.js';

const WITH_MAT = parsePose(
  'asanakit: 3\nkind: pose\nid: on-a-mat\nname: On a mat\nprops:\n  - type: mat\nmuscles:\n  engaged: [quadriceps]\n',
  'on-a-mat.pose.yaml',
);
const SKELETON = solvePose(WITH_MAT);
const LINES = STYLES[DEFAULT_STYLE_ID];
/** With dots on its joints, so that there is something to light. */
const DOTTED: Style = { ...LINES, figure: { ...LINES.figure, joints: 'dots' } };
const LOOK = { style: DOTTED, engaged: WITH_MAT.muscles.engaged, stretched: [], props: WITH_MAT.props, handles: true };

type Resource = BufferGeometry | Material;

const resourcesOf = (root: Object3D): Set<Resource> => {
  const found = new Set<Resource>();
  root.traverse((object) => {
    const mesh = object as Partial<Mesh>;
    if (mesh.geometry !== undefined) found.add(mesh.geometry);
    for (const material of [mesh.material ?? []].flat()) found.add(material);
  });
  return found;
};

/**
 * What the graphics card would hold. A renderer loads what it finds in the scene when it draws, and lets go of it
 * when it hears `dispose`; its own count, `renderer.info.memory`, follows the same two moments but needs WebGL.
 */
const watchCard = () => {
  const loaded = new Set<Resource>();
  return {
    loaded,
    draw: (stage: Stage): void => {
      for (const resource of resourcesOf(stage.scene)) {
        if (loaded.has(resource)) continue;
        loaded.add(resource);
        (resource as BufferGeometry).addEventListener('dispose', () => loaded.delete(resource));
      }
      stage.drawn();
    },
  };
};

const meshNamed = (stage: Stage, name: string): Mesh<BufferGeometry, MeshStandardMaterial> => {
  const found = stage.scene.getObjectByName(name);
  // A part of the figure is a group, and the first mesh in it is its surface.
  const mesh = found instanceof Mesh ? found : found?.children[0];
  if (mesh === undefined) throw new Error(`no ${name} in the scene`);
  return mesh as Mesh<BufferGeometry, MeshStandardMaterial>;
};

const colourOf = (stage: Stage, name: string): string => meshNamed(stage, name).material.color.getHexString();

describe('replacing the figure', () => {
  test('a hundred times keeps as many geometries and materials as once', () => {
    const stage = createStage();
    const card = watchCard();
    stage.highlight('head');
    stage.show(SKELETON, LOOK);
    card.draw(stage);
    const once = card.loaded.size;
    for (let i = 1; i <= 100; i += 1) {
      stage.show(SKELETON, LOOK);
      stage.highlight(i % 2 === 0 ? 'head' : 'thighL');
      card.draw(stage);
      expect(card.loaded.size).toBe(resourcesOf(stage.scene).size);
    }
    expect(card.loaded.size).toBe(once);
  });

  test('the old figure stays loaded until the new one is drawn, so its shaders are not compiled again', () => {
    const stage = createStage();
    const card = watchCard();
    stage.show(SKELETON, LOOK);
    card.draw(stage);
    const thigh = meshNamed(stage, 'bone:thighL').geometry;
    stage.show(SKELETON, LOOK);
    expect(card.loaded.has(thigh)).toBe(true);
    card.draw(stage);
    expect(card.loaded.has(thigh)).toBe(false);
  });

  test('disposing the stage leaves nothing behind', () => {
    const stage = createStage();
    const card = watchCard();
    stage.show(SKELETON, LOOK);
    stage.highlight('handR');
    card.draw(stage);
    stage.show(SKELETON, LOOK);
    stage.dispose();
    expect(card.loaded.size).toBe(0);
  });
});

test('the stage is empty at first, and then holds the last figure alone', () => {
  const stage = createStage();
  expect(stage.shown()).toBeNull();
  stage.show(SKELETON, LOOK);
  stage.show(SKELETON, LOOK);
  const figures = stage.scene.children.filter(({ name }) => name === 'asanakit-figure');
  expect(figures).toEqual([stage.shown()?.figure]);
});

test('the shown skeleton is where the figure is seen: on the floor with the thickness of its lines', () => {
  const stage = createStage();
  stage.show(SKELETON, LOOK);
  const knee = stage.shown()?.skeleton.landmarks.kneeL ?? [0, 0, 0];
  expect(meshNamed(stage, 'joint:kneeL').getWorldPosition(new Vector3()).toArray()).toEqual([...knee]);
  expect(knee[1]).toBeGreaterThan(SKELETON.landmarks.kneeL[1]);
  expect(stage.shown()?.lift).toBeCloseTo(knee[1] - SKELETON.landmarks.kneeL[1], 9);
});

/** It floats, turned over and partly under the floor, so nothing puts it back onto the floor. */
const SUNK = solvePose(parsePose(
  'asanakit: 3\nkind: pose\nid: sunk\nname: Sunk\nfigure: { grounded: false, root: { position: [0, 0.2, 0], pitch: -30 } }\n', 'sunk.pose.yaml',
));

test.each(['stick', 'outline', 'solid'] as const)('a finger takes hold of a figure under the floor where it is seen, in the style %s', (id) => {
  const stage = createStage();
  stage.show(SUNK, { ...LOOK, style: STYLES[id] });
  const { landmarks, bounds } = stage.shown()?.skeleton ?? SUNK;
  expect(bounds.minY).toBeLessThan(-0.05);
  for (const joint of ['kneeL', 'wristR', 'ankleL'] as const) {
    expect(meshNamed(stage, `grab:${joint}`).getWorldPosition(new Vector3()).toArray(), joint).toEqual([...landmarks[joint]]);
  }
});

test('the background is that of the style', () => {
  const stage = createStage();
  stage.show(SKELETON, { ...LOOK, style: { ...LINES, background: '#f3f7fb' } });
  expect(stage.scene.background).toEqual(new Color('#f3f7fb'));
});

describe('highlighting a bone', () => {
  test('works for every bone, the head included, and gives every colour back', () => {
    const stage = createStage();
    stage.show(SKELETON, LOOK);
    for (const bone of BONE_IDS) {
      const part = bone === 'head' ? 'head:skull' : `bone:${bone}`;
      const own = colourOf(stage, part);
      stage.highlight(bone);
      expect(colourOf(stage, part), bone).toBe('3b49b4');
      stage.highlight(null);
      expect(colourOf(stage, part), bone).toBe(own);
    }
  });

  test('lights the joint at the end of the bone, and not the invisible sphere around it', () => {
    const stage = createStage();
    stage.show(SKELETON, LOOK);
    const unlit = meshNamed(stage, 'grab:kneeL').material;
    stage.highlight('thighL');
    expect(colourOf(stage, 'joint:kneeL')).toBe('3b49b4');
    expect(meshNamed(stage, 'grab:kneeL').material).toBe(unlit);
  });

  test('leaves the outline and the shade of the head, so one still sees which way it looks', () => {
    const stage = createStage();
    stage.show(SKELETON, LOOK);
    const own = ['head:rim', 'head:occiput'].map((name) => meshNamed(stage, name).material);
    stage.highlight('head');
    expect(['head:rim', 'head:occiput'].map((name) => meshNamed(stage, name).material)).toEqual(own);
  });

  test('stays on the bone when the figure is replaced', () => {
    const stage = createStage();
    stage.highlight('forearmR');
    stage.show(SKELETON, LOOK);
    expect(colourOf(stage, 'bone:forearmR')).toBe('3b49b4');
  });
});
