import {
  Box3, type BufferGeometry, type Group, type Intersection, Line3, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, Raycaster, Triangle, Vector3,
} from 'three';
import { describe, expect, test } from 'vitest';
import {
  BONE_IDS, type BoneId, completePose, DEFAULT_STYLE_ID, headFrame, HEAD_RADII, LIMB_RADII, MUSCLE_IDS, type MuscleEntry, type PoseSpecInput,
  type Skeleton, solvePose, STYLES, type Style, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { buildFigureScene } from './scene.js';
import type { FigureSceneOptions } from './scene-options.js';

const solve = (figure: PoseSpecInput['figure'] = {}): Skeleton =>
  solvePose(completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure }));

const BENT = solve({ joints: { upperArmL: { abduct: 90 }, shinR: 45, head: { twist: 25 } } });
const LYING = solve({ root: { pitch: -90 } });
const DEFAULT = STYLES[DEFAULT_STYLE_ID];

/** The style, with every colour of its figure told apart from the others. */
const withBody = (body: Style['figure']['body'], more: Partial<Style['figure']> = {}): Style => ({
  ...DEFAULT,
  background: '#fafafa',
  figure: { ...DEFAULT.figure, body, stroke: '#102030', strokeLeft: '#405060', ...more },
  head: { ...DEFAULT.head, fill: '#708090', stroke: '#a0b0c0', shade: '#d0e0f0' },
  muscles: { ...DEFAULT.muscles, show: true, engaged: '#cc0000', stretched: '#0000cc' },
});
const [LINES, OUTLINE, SOLID] = [withBody('line'), withBody('outline'), withBody('solid')];

type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

const partsOf = (root: Object3D): Part[] => {
  const found: Part[] = [];
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (object instanceof Mesh) found.push(object as Part);
  });
  return found;
};

const bone = (scene: Group, id: BoneId): Object3D => {
  const found = scene.children.find(({ name }) => name === `bone:${id}`);
  if (found === undefined) throw new Error(`no bone:${id} in the scene`);
  return found;
};

const colourOf = ({ material }: Part): string => `#${material.color.getHexString()}`;
const coloursOf = (object: Object3D): Set<string> => new Set(partsOf(object).map(colourOf));
const sceneOf = (skeleton: Skeleton, options: FigureSceneOptions): Group => buildFigureScene(skeleton, options);

/** Every corner of a mesh, in the room. */
const cornersOf = (mesh: Part): Vector3[] => {
  const { position } = mesh.geometry.attributes;
  if (position === undefined) throw new Error('a mesh without corners');
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
};

/** How far the corners near one end of a bone are from its line. */
const radiusAt = (mesh: Part, end: Vec3, other: Vec3): number => {
  const [tip, axis] = [new Vector3(...end), new Vector3(...other).sub(new Vector3(...end)).normalize()];
  const near = cornersOf(mesh).map((corner) => corner.sub(tip)).filter((corner) => corner.length() < 0.06);
  return Math.max(...near.map((corner) => corner.clone().addScaledVector(axis, -corner.dot(axis)).length()));
};

describe('buildFigureScene', () => {
  test('has one named part for each bone, whatever the figure is drawn as', () => {
    const names = sceneOf(BENT, { style: LINES }).children.map(({ name }) => name).filter((name) => name.startsWith('bone:'));
    expect(names.sort()).toEqual(BONE_IDS.map((id) => `bone:${id}`).sort());
  });

  test('keeps the figure in solver space: y-up, about one unit tall', () => {
    const { min, max } = new Box3().setFromObject(sceneOf(BENT, {}), true);
    expect(min.y).toBeCloseTo(0, 3);
    expect(max.y).toBeGreaterThan(0.9);
    expect(max.y).toBeLessThan(1.1);
  });

  test('has no dots on the joints, unless the style has them', () => {
    const dots = (style: Style): number => sceneOf(BENT, { style }).children.filter(({ name }) => name.startsWith('joint:')).length;
    expect(dots(LINES)).toBe(0);
    expect(dots(withBody('line', { joints: 'dots' }))).toBe(14);
  });
});

describe('every colour is a token of the style', () => {
  test('a figure of lines has the colours of its pen', () => {
    const scene = sceneOf(BENT, { style: LINES });
    expect(coloursOf(bone(scene, 'thighL'))).toEqual(new Set([LINES.figure.strokeLeft]));
    expect(coloursOf(bone(scene, 'thighR'))).toEqual(new Set([LINES.figure.stroke]));
    expect(coloursOf(bone(scene, 'spine'))).toEqual(new Set([LINES.figure.stroke]));
  });

  test('a filled body has them too, and an outlined one is paper with a line round it', () => {
    expect(coloursOf(bone(sceneOf(BENT, { style: SOLID }), 'thighL'))).toEqual(new Set([SOLID.figure.strokeLeft]));
    expect(coloursOf(bone(sceneOf(BENT, { style: OUTLINE }), 'handL'))).toEqual(new Set([OUTLINE.background, OUTLINE.figure.strokeLeft]));
  });

  test('the head has its paper, its outline and the shade of its back, as strong as on paper', () => {
    const parts = partsOf(bone(sceneOf(BENT, { style: LINES }), 'head'));
    const { fill, stroke, shade, shadeOpacity } = LINES.head;
    expect(parts.map(({ name }) => name)).toEqual(['head:skull', 'head:rim', 'head:occiput']);
    expect(parts.map(colourOf)).toEqual([fill, stroke, shade]);
    expect(parts[2]?.material.opacity).toBe(shadeOpacity);
  });

  test.each(Object.values(STYLES).map((style) => [style.id, style] as const))('in the style %s nothing has another colour', (_, style) => {
    const { figure, head, props, background } = style;
    const scene = sceneOf(BENT, { style, props: completePose({
      asanakit: 4, kind: 'pose', id: 't', name: 'T', props: [{ type: 'mat' }, { type: 'block', at: 'wristL' }, { type: 'strap', from: 'wristL', to: 'toeR' }],
    }).props });
    const tokens = [figure.stroke, figure.strokeLeft, head.fill, head.stroke, head.shade, props.fill, props.stroke, background];
    for (const colour of coloursOf(scene)) expect(tokens).toContain(colour);
  });
});

describe('the muscles of the pose lie on the skin', () => {
  const work = { engaged: ['quadriceps', 'erectorSpinae'], stretched: ['biceps'] } as const;
  const musclesIn = (style: Style): Part[] =>
    partsOf(sceneOf(BENT, { style, ...work })).filter(({ name }) => name.startsWith('muscle:'));

  test('as patches in the tone of their work, and no bone changes its colour', () => {
    const tones = (id: MuscleEntry) => new Set(musclesIn(OUTLINE).filter(({ name }) => name === `muscle:${id}`).map(colourOf));
    // Under each patch lies a little of the paper.
    expect(tones('quadriceps')).toEqual(new Set([OUTLINE.background, OUTLINE.muscles.engaged]));
    expect(tones('biceps')).toEqual(new Set([OUTLINE.background, OUTLINE.muscles.stretched]));
    expect(coloursOf(bone(sceneOf(BENT, { style: OUTLINE, ...work }), 'thighL'))).toEqual(new Set([OUTLINE.background, OUTLINE.figure.strokeLeft]));
  });

  test('a muscle with a side only on that side, each called after its entry, and where it does both it has both tones', () => {
    const parts = partsOf(sceneOf(BENT, { style: OUTLINE, engaged: ['quadricepsL'], stretched: ['quadriceps'] })).filter(({ name }) => name.startsWith('muscle:'));
    expect(new Set(parts.map(({ name }) => name))).toEqual(new Set(['muscle:quadricepsL', 'muscle:quadricepsR']));
    for (const part of parts) {
      const isLeft = part.name.endsWith('L');
      // The left thigh is at +x.
      for (const { x } of cornersOf(part)) expect(x > 0).toBe(isLeft);
    }
    const tones = (id: MuscleEntry) => new Set(parts.filter(({ name }) => name === `muscle:${id}`).map(colourOf));
    expect(tones('quadricepsL')).toEqual(new Set([OUTLINE.background, OUTLINE.muscles.engaged, OUTLINE.muscles.stretched]));
    expect(tones('quadricepsR')).toEqual(new Set([OUTLINE.background, OUTLINE.muscles.stretched]));
  });

  test('only in a style that shows muscles, and on a body', () => {
    expect(musclesIn({ ...OUTLINE, muscles: { ...OUTLINE.muscles, show: false } })).toEqual([]);
    expect(musclesIn(LINES)).toEqual([]);
  });

  test('with their faces outward, so that skin is not transparent', () => {
    const axis = (from: Vec3, to: Vec3) => new Line3(new Vector3(...from), new Vector3(...to));
    const { thighL, thighR } = BENT.bones;
    for (const { geometry } of musclesIn(OUTLINE).filter(({ name }) => name === 'muscle:quadriceps')) {
      const corner = (i: number): Vector3 => new Vector3().fromBufferAttribute(geometry.getAttribute('position'), geometry.getIndex()?.getX(i) ?? 0);
      const middle = 3 * Math.floor((geometry.getIndex()?.count ?? 0) / 6);
      const [a, b, c] = [corner(middle), corner(middle + 1), corner(middle + 2)];
      const thigh = a.x > 0 ? axis(thighL.start, thighL.end) : axis(thighR.start, thighR.end);
      const outward = a.clone().sub(thigh.closestPointToPoint(a, true, new Vector3()));
      expect(new Triangle(a, b, c).getNormal(new Vector3()).dot(outward)).toBeGreaterThan(0);
    }
  });

  test('over the body also in the nape, where the trunk reaches out to the shoulders', () => {
    const parts = partsOf(sceneOf(solve(), { style: STYLES.anatomy, engaged: ['erectorSpinae', 'trapezius'] }));
    const body = parts.filter(({ name }) => name === 'solid');
    const REACH = 0.03;
    const under = parts.filter((part) => part.name.startsWith('muscle:') && colourOf(part) === STYLES.anatomy.muscles.engaged).flatMap((part) => {
      part.geometry.computeVertexNormals();
      const outward = part.geometry.getAttribute('normal');
      return cornersOf(part).filter((_, i) => i % 3 === 0).flatMap((corner, k) => {
        const normal = new Vector3().fromBufferAttribute(outward, 3 * k);
        if (normal.lengthSq() === 0) return [];
        const ray = new Raycaster(corner.addScaledVector(normal, REACH), normal.negate(), 0, REACH);
        return [Math.max(0, ...ray.intersectObjects(body, false).map(({ distance }) => REACH - distance))];
      });
    });
    expect(under.length).toBeGreaterThan(500);
    // A few at the rim of what bulges lie a hair under it, because their neighbours are raised and they are not.
    expect(under.filter((deep) => deep > 0.001).length / under.length).toBeLessThan(0.02);
  });

  test('each patch lies clearly over its ground, also where many muscles work, so the two do not flicker', () => {
    // No pose of the library works more than eleven muscles.
    const eleven = MUSCLE_IDS.slice(-11);
    const EVERY = 5;
    const sheets = partsOf(sceneOf(BENT, { style: STYLES.anatomy, engaged: eleven })).filter(({ name }) => name.startsWith('muscle:'));
    const isGround = (part: Part): boolean => colourOf(part) === STYLES.anatomy.background;
    const gaps = sheets.flatMap((patch, at) => {
      if (isGround(patch)) return [];
      const corners = cornersOf(patch);
      const index = Array.from(patch.geometry.getIndex()?.array ?? []);
      // The sheets come strip by strip, the ground of a strip first.
      const ground = sheets.slice(0, at).filter(isGround).at(-1) as Part;
      // Every fifth face: a ray asks every face of the ground, so all of them take half a minute on a busy machine.
      return Array.from({ length: Math.ceil(index.length / 3 / EVERY) }, (_, n) => {
        const i = n * EVERY;
        const face = new Triangle(...([0, 1, 2].map((k) => corners[index[3 * i + k] as number]) as [Vector3, Vector3, Vector3]));
        if (face.getArea() < 1e-9) return [];
        const [middle, normal] = [face.getMidpoint(new Vector3()), face.getNormal(new Vector3())];
        // From a little above the patch down: what of the ground it meets, and how far below the patch.
        const ray = new Raycaster(middle.clone().addScaledVector(normal, 0.002), normal.clone().negate(), 0, 0.005);
        const hits: Intersection[] = [];
        Mesh.prototype.raycast.call(ground, ray, hits);
        return hits.map(({ distance }) => distance - 0.002);
      }).flat();
    });
    expect(gaps.length).toBeGreaterThan(1000);
    // What a depth buffer of 24 bits tells apart 2.5 from a camera that sees from 0.01 on, as in the viewer.
    const depthStep = 2.5 ** 2 / (0.01 * 2 ** 24);
    expect(Math.min(...gaps)).toBeGreaterThan(depthStep);
  });

  test('a finger goes through them to the bone', () => {
    const scene = sceneOf(BENT, { style: OUTLINE, ...work });
    scene.updateMatrixWorld(true);
    const [x, y] = new Vector3(...BENT.bones.thighL.start).lerp(new Vector3(...BENT.bones.thighL.end), 0.5).toArray();
    const hits = new Raycaster(new Vector3(x, y, 2), new Vector3(0, 0, -1)).intersectObject(scene);
    expect(hits[0]?.object.parent?.name).toBe('bone:thighL');
  });
});

describe('the line round an outlined body', () => {
  test('is as wide as on paper, half of it inside the edge', () => {
    const [paper, line] = partsOf(bone(sceneOf(BENT, { style: OUTLINE }), 'forearmR')) as [Part, Part];
    const { start, end } = BENT.bones.forearmR;
    const radius = LIMB_RADII.forearmR?.start ?? NaN;
    const half = OUTLINE.figure.strokeWidth / 2;
    expect(radiusAt(paper, start, end)).toBeCloseTo(radius - half, 3);
    expect(radiusAt(line, start, end)).toBeCloseTo(radius + half, 3);
  });

  test('is only round it: seen from above, no line crosses the belly of a figure that lies like savasana', () => {
    const leg = { abduct: 6, twist: 30 };
    const skeleton = solve({ root: { pitch: -90 }, joints: { upperArmL: { abduct: 25 }, upperArmR: { abduct: 25 }, thighL: leg, thighR: leg } });
    const scene = sceneOf(skeleton, { style: STYLES.outline });
    scene.updateMatrixWorld(true);
    const [hip, neck] = [new Vector3(...skeleton.landmarks.hipCenter), new Vector3(...skeleton.landmarks.neckBase)];
    const eye = hip.clone().lerp(neck, 0.5).setY(2.5);
    const steps = Array.from({ length: 36 }, (_, i) => i / 35);
    const seen = steps.flatMap((up) => steps.map((across) => {
      const at = hip.clone().lerp(neck, up).add(new Vector3((across - 0.5) * 0.09, 0, 0));
      return new Raycaster(eye, at.sub(eye).normalize()).intersectObject(scene)[0]?.object.name;
    }));
    expect(new Set(seen)).toEqual(new Set(['solid']));
  });

  test.each([0, 45, 90, 135])('has no gap along a twisted trunk, from the hips to under the arms, seen from %s degrees', (azimuth) => {
    const arm = { abduct: 90 };
    const skeleton = solve({ joints: { spine: { flex: 20, twist: 15 }, thorax: { twist: 25 }, upperArmL: arm, upperArmR: arm } });
    const scene = sceneOf(skeleton, { style: STYLES.outline });
    scene.updateMatrixWorld(true);
    const [hip, neck] = [new Vector3(...skeleton.landmarks.hipCenter), new Vector3(...skeleton.landmarks.neckBase)];
    const turn = (azimuth * Math.PI) / 180;
    const [toEye, across] = [new Vector3(Math.sin(turn), 0, Math.cos(turn)), new Vector3(Math.cos(turn), 0, -Math.sin(turn))];
    // From the middle of the trunk outward: first only paper, then only the line, then nothing.
    const ways = Array.from({ length: 11 }, (_, i) => hip.clone().lerp(neck, i / 20)).flatMap((middle) => [1, -1].map((side) =>
      Array.from({ length: 170 }, (_, i) => {
        const from = middle.clone().addScaledVector(across, side * i * 0.001).addScaledVector(toEye, 2);
        const seen = new Raycaster(from, toEye.clone().negate()).intersectObject(scene)[0]?.object.name;
        return seen === 'solid' ? 'p' : seen === 'rim' ? 'l' : ' ';
      }).join('')));
    expect(ways.filter((way) => !/^p+l{4,} +$/.test(way))).toEqual([]);
  });
});

describe('every measure is one of the engine', () => {
  test('a filled body has the radii of the body table, at both ends of every limb and in any size', () => {
    const skeleton = solve({ root: { scale: 0.5 } });
    const scene = sceneOf(skeleton, { style: SOLID });
    for (const id of BONE_IDS) {
      const radii = LIMB_RADII[id];
      if (radii === undefined) continue;
      const { start, end } = skeleton.bones[id];
      const [mesh] = partsOf(bone(scene, id)) as [Part];
      // A ball of flat faces is up to a hundredth narrower than a round one.
      expect(radiusAt(mesh, start, end) / (radii.start * 0.5), `${id}, start`).toBeCloseTo(1, 1);
      expect(radiusAt(mesh, end, start) / (radii.end * 0.5), `${id}, end`).toBeGreaterThan(0.98);
    }
  });

  test('a line is as thick as the pen of the style, and no thicker at a joint', () => {
    const ruled: Style = { ...LINES, hand: 0 };
    const [mesh] = partsOf(bone(sceneOf(BENT, { style: ruled }), 'thighR')) as [Part];
    const { start, end } = BENT.bones.thighR;
    expect(radiusAt(mesh, start, end)).toBeCloseTo(ruled.figure.strokeWidth / 2, 3);
    expect(radiusAt(mesh, end, start)).toBeCloseTo(ruled.figure.strokeWidth / 2, 3);
  });

  test('the head is the oval of the style, as deep as the body table says', () => {
    const ruled: Style = { ...LINES, hand: 0 };
    const sizes = partsOf(bone(sceneOf(solve(), { style: ruled }), 'head')).map((part) =>
      new Box3().setFromObject(part, true).getSize(new Vector3()).toArray());
    const [paper = [], line = []] = sizes;
    [LINES.head.rx, LINES.head.ry, HEAD_RADII.front].forEach((radius, axis) => {
      // As on paper, half of the line is inside the oval and half outside.
      const [inner = NaN, outer = NaN] = [paper[axis], line[axis]];
      expect((inner + outer) / 4).toBeCloseTo(radius, 3);
      expect((outer - inner) / 2).toBeCloseTo(ruled.head.strokeWidth, 3);
    });
  });

  test('the shade lies on the back of the head, away from the face', () => {
    const occiput = partsOf(bone(sceneOf(BENT, { style: LINES }), 'head'))[2] as Part;
    const frame = headFrame(BENT);
    const face = new Vector3(...frame.forward);
    const centre = new Box3().setFromObject(partsOf(bone(sceneOf(BENT, { style: LINES }), 'head'))[0] as Part, true).getCenter(new Vector3());
    for (const corner of cornersOf(occiput)) expect(corner.sub(centre).dot(face)).toBeLessThan(0.001);
  });

  test('a hand and a foot are made of the pieces of the table: a flat palm, a sole on the floor', () => {
    const scene = sceneOf(solve(), { style: SOLID });
    const sizeOf = (id: BoneId): Vector3 => new Box3().setFromObject(bone(scene, id), true).getSize(new Vector3());
    const [hand, foot] = [sizeOf('handL'), sizeOf('footL')];
    expect(partsOf(bone(scene, 'handL'))).toHaveLength(3);
    expect(partsOf(bone(scene, 'footL'))).toHaveLength(2);
    expect(hand.z).toBeLessThan(hand.x / 2);
    expect(foot.z).toBeGreaterThan(2 * foot.x);
  });
});

describe('where a limb begins, the trunk has a round end of the same size', () => {
  /** The first part a look from the left meets, at points all over the joint. */
  const seenAt = (scene: Group, joint: 'hipJointL' | 'shoulderL'): Set<string | undefined> => {
    scene.updateMatrixWorld(true);
    const centre = new Vector3(...solve().landmarks[joint]);
    const steps = Array.from({ length: 21 }, (_, i) => (i - 10) * 0.0015);
    const looks = steps.flatMap((up) => steps.map((front) => centre.clone().add(new Vector3(1, up, front))));
    return new Set(looks.map((from) => new Raycaster(from, new Vector3(-1, 0, 0)).intersectObject(scene)[0]?.object.parent?.name));
  };

  test.each([['hipJointL', 'bone:thighL'], ['shoulderL', 'bone:upperArmL']] as const)('the limb covers it at %s, without flecks of the trunk', (joint, limb) => {
    // The arm points forward: hanging down, it is in front of the hip, because the shoulders are wider than the hips.
    expect(seenAt(sceneOf(solve({ joints: { upperArmL: 90 } }), { style: SOLID }), joint)).toEqual(new Set([limb]));
  });
});

describe('the figure lies on its mat', () => {
  const props = completePose({ asanakit: 4, kind: 'pose', id: 't', name: 'T', props: [{ type: 'mat' }] }).props;

  test.each([['lines', LINES], ['an outlined body', OUTLINE], ['a filled body', SOLID]] as const)('%s on the back', (_, style) => {
    const scene = sceneOf(LYING, { style, props });
    const figure = scene.children.filter(({ name }) => name.startsWith('bone:')).map((part) => new Box3().setFromObject(part, true).min.y);
    const lowest = Math.min(...figure);
    expect(lowest).toBeGreaterThan(-1e-6);
    // The mesh of the trunk is 0.0015 smaller than the body, so that a limb covers it where they meet.
    expect(lowest).toBeLessThan(0.002);
  });
});

describe('ink and paper are flat, and only a filled body is shaded by the light', () => {
  const looksOf = (body: Style['figure']['body'], id: BoneId) => {
    const style: Style = { ...LINES, figure: { ...LINES.figure, body } };
    return partsOf(bone(sceneOf(BENT, { style }), id)).map(({ material }) => material);
  };

  test.each([['line', 'thighL'], ['line', 'head'], ['outline', 'thighL'], ['outline', 'spine'], ['solid', 'head']] as const)(
    'in a style with the body `%s` the part %s has its exact colour under any lamp',
    (body, id) => {
      const looks = looksOf(body, id);
      expect(looks.length).toBeGreaterThan(0);
      for (const look of looks) expect(look).toBeInstanceOf(MeshBasicMaterial);
    },
  );

  test('a filled body has no lines, so the light has to show its shape', () => {
    for (const look of looksOf('solid', 'thighL')) expect(look).toBeInstanceOf(MeshStandardMaterial);
  });
});
