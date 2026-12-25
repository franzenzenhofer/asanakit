import { describe, expect, test } from 'vitest';
import { HEAD_RADII } from '../core/body.js';
import type { CameraAngles } from '../core/camera.js';
import { headFrame } from '../core/head.js';
import type { Vec2 } from '../core/vec2.js';
import { add3, normalize3, scale3, type Vec3 } from '../core/vec3.js';
import { parsePose } from '../format/index.js';
import { viewProjector } from './camera.js';
import { backOfHead, headOutline, headShape } from './head-shape.js';
import { sceneOf } from './scene.js';

const POSE = parsePose(
  'asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  joints:\n    neck: 25\n    head: { flex: 20, abduct: 15, twist: 40 }\n',
  't.pose.yaml',
);

const CAMERAS: readonly CameraAngles[] = [
  { azimuth: 0, elevation: 0, roll: 0 },
  { azimuth: -84, elevation: 0, roll: 0 },
  { azimuth: 160, elevation: 35, roll: 0 },
  { azimuth: 20, elevation: 90, roll: 0 },
  { azimuth: -130, elevation: -50, roll: 30 },
];

/** Points spread evenly over a ball: a spiral from pole to pole. */
const BALL: readonly Vec3[] = Array.from({ length: 4000 }, (_, i) => {
  const height = 1 - (2 * i + 1) / 4000;
  const turn = i * 2.399963;
  const radius = Math.sqrt(1 - height * height);
  return [radius * Math.cos(turn), height, radius * Math.sin(turn)];
});

const winding = (outline: readonly Vec2[], [x, y]: Vec2): boolean =>
  outline.reduce((inside, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length] as Vec2;
    return ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax) ? !inside : inside;
  }, false);

describe.each(CAMERAS)('a tilted, turned head seen from azimuth $azimuth, elevation $elevation, roll $roll', (camera) => {
  const { ctx } = sceneOf(POSE, { camera });
  const shape = headShape(ctx);
  const { centre, left, up, forward } = headFrame(ctx.skeleton.source);
  const toView = viewProjector(camera);
  /** Every point of the surface, projected one by one, without the formula. */
  const surface = BALL.map(([ear, crown, face]) => {
    const offsets = [scale3(left, ear * HEAD_RADII.side), scale3(up, crown * HEAD_RADII.up), scale3(forward, face * HEAD_RADII.front)];
    const [x, y] = toView(offsets.reduce(add3, centre));
    const normal = add3(add3(scale3(left, ear / HEAD_RADII.side), scale3(up, crown / HEAD_RADII.up)), scale3(forward, face / HEAD_RADII.front));
    // 1 where the surface faces the camera, 0 at the outline, negative where it is turned away.
    return { at: ctx.proj.p([x, y]), face, towardCamera: toView(normalize3(normal))[2] };
  });

  test('the outline goes round all of it and is no wider', () => {
    const { centre: [cx, cy], across, down } = headOutline(shape);
    const area = across[0] * down[1] - across[1] * down[0];
    const reach = surface.map(({ at: [x, y] }) =>
      Math.hypot(((x - cx) * down[1] - (y - cy) * down[0]) / area, ((y - cy) * across[0] - (x - cx) * across[1]) / area),
    );
    expect(Math.max(...reach)).toBeLessThan(1 + 1e-6);
    expect(Math.max(...reach)).toBeGreaterThan(0.999);
  });

  test('the shade covers what is seen of the back, and nothing of the face', () => {
    const shade = backOfHead(shape);
    // The shade is a polygon, so points right at one of its two edges are left out.
    const clear = surface.filter(({ face, towardCamera }) => towardCamera > 0.1 && Math.abs(face) > 0.08);
    const wrong = clear.filter(({ at, face }) => winding(shade, at) !== face < 0);
    expect(clear.length).toBeGreaterThan(1000);
    expect(wrong).toEqual([]);
  });
});
