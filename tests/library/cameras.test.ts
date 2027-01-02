import { describe, expect, test } from 'vitest';
import { type LandmarkId, LANDMARK_IDS, type PoseSpec, resolveCamera, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/*
 * The own camera of every bundled pose follows "The camera" in docs/library/README.md. The rule speaks of the
 * body, so it is measured on the solved figure: where the root is turned, the name of a preset says nothing.
 */

const poses = [...bundledLibrary().poses.values()];

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

/** From the figure to the viewer. */
const towardViewer = (pose: PoseSpec): Vec3 => {
  const { azimuth, elevation } = resolveCamera(pose.camera);
  const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
};

type At = Record<LandmarkId, Vec3>;

/** 1 when the chest looks at the viewer, 0 when it is seen edge on, -1 when the back is seen. */
const chestToViewer = (at: At, viewer: Vec3): number =>
  dot(unit(cross(minus(at.shoulderL, at.shoulderR), minus(at.neckBase, at.waist))), viewer);

const LIMBS: readonly (readonly [LandmarkId, LandmarkId])[] = (['L', 'R'] as const).flatMap((side) => [
  [`shoulder${side}`, `elbow${side}`], [`elbow${side}`, `wrist${side}`],
  [`hipJoint${side}`, `knee${side}`], [`knee${side}`, `ankle${side}`],
] as const);

const isArm = (id: LandmarkId): boolean => /^(shoulder|elbow|wrist|handTip)/.test(id);

/** The arms and legs that the claims of the pose name; all four when they name none. */
const definingLimbs = (pose: PoseSpec): typeof LIMBS => {
  const claims = JSON.stringify(pose.expect);
  const named = LANDMARK_IDS.filter((id) => /^(knee|ankle|toe|elbow|wrist|handTip)/.test(id) && claims.includes(`"${id}"`));
  const limbs = LIMBS.filter(([, end]) => named.some((id) => id.at(-1) === end.at(-1) && isArm(id) === isArm(end)));
  return limbs.length === 0 ? LIMBS : limbs;
};

/** How much of the length of the defining limbs the picture shows; the rest points at the viewer. */
const lengthSeen = (pose: PoseSpec): number => {
  const { landmarks } = solvePose(pose);
  const viewer = towardViewer(pose);
  const bones = definingLimbs(pose).map(([start, end]) => minus(landmarks[end], landmarks[start]));
  const seen = bones.map((bone) => Math.sqrt(Math.max(0, dot(bone, bone) - dot(bone, viewer) ** 2)));
  return seen.reduce((sum, length) => sum + length, 0) / bones.reduce((sum, bone) => sum + Math.hypot(...bone), 0);
};

const idsOf = (wrong: readonly PoseSpec[]): string[] => wrong.map(({ id }) => id).sort();

describe('the own camera of a bundled pose', () => {
  test('stands on the right side of the figure or before it, unless the chest opens to the other side', () => {
    const wrong = poses.filter((pose) => {
      const { landmarks } = solvePose(pose);
      const viewer = towardViewer(pose);
      // In a twist only the hips or only the shoulders are square to the camera.
      const rightIsNear = [minus(landmarks.hipJointR, landmarks.hipJointL), minus(landmarks.shoulderR, landmarks.shoulderL)]
        .some((leftToRight) => dot(leftToRight, viewer) > -0.02);
      return !rightIsNear && chestToViewer(landmarks, viewer) < 0.5;
    });
    expect(idsOf(wrong)).toEqual([]);
  });

  test('shows at least 60 percent of the length of the limbs that define the pose', () => {
    expect(idsOf(poses.filter((pose) => lengthSeen(pose) < 0.6))).toEqual([]);
  });

  // One row of a sheet reads as one series only when nobody has to walk around the figure from cell to cell.
  test.each([
    ['a fold over one or two straight legs', { azimuth: -60, elevation: 30 }, [
      'paschimottanasana', 'ardha-baddha-padma-paschimottanasana', 'triang-mukha-eka-pada-paschimottanasana', 'janu-sirsasana-a',
      'janu-sirsasana-b', 'janu-sirsasana-c', 'paschimottanasana-b', 'paschimottanasana-d', 'marichyasana-a', 'maha-mudra', 'eka-pada-sirsasana-b',
    ]],
    ['a seat with folded legs, and a fold between wide legs', { azimuth: 0, elevation: 30 }, [
      'padmasana', 'sukhasana', 'baddha-konasana', 'agnistambhasana', 'gomukhasana', 'upavistha-konasana', 'kurmasana', 'siddhasana',
      'baddha-konasana-a', 'baddha-konasana-b', 'garbha-pindasana', 'supta-kurmasana', 'baddha-padmasana', 'parvatasana',
    ]],
    ['limbs spread on the floor, lying on the back', { azimuth: -60, elevation: 45 }, [
      'savasana', 'supta-baddha-konasana', 'supta-virasana', 'supta-padangusthasana-b', 'supta-matsyendrasana', 'jathara-parivartanasana',
    ]],
  ] as const)('is the same for %s', (_group, view, ids) => {
    const group = poses.filter(({ id }) => (ids as readonly string[]).includes(id));
    expect(group).toHaveLength(ids.length);
    expect(idsOf(group.filter(({ camera }) => {
      const { azimuth, elevation } = resolveCamera(camera);
      return azimuth !== view.azimuth || elevation !== view.elevation;
    }))).toEqual([]);
  });

  /** From steeper above than this the mat is no floor any more, and a figure that lies on it stands in a small picture. */
  const STEEPEST = 45;

  test('never looks down so steeply that a lying figure seems to stand', () => {
    expect(idsOf(poses.filter(({ camera }) => resolveCamera(camera).elevation > STEEPEST))).toEqual([]);
  });
});
