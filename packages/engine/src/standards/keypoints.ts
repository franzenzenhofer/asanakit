/**
 * Export a solved skeleton as keypoints in the two standard layouts, so asanakit
 * output can feed anything that already speaks pose-estimation data.
 *
 * The landmark NAMES and EDGE lists below restate the public layouts of
 * MediaPipe BlazePose (33) and COCO (17), as published in the Apache-2.0
 * licensed tfjs-models / mediapipe projects. Only the layout is reused; the
 * geometry is asanakit's own - and since the rig is 3D, every keypoint carries
 * a real z (MediaPipe convention: hip-relative, negative toward the camera).
 */
import { bodyPoint, HEEL, LITTLE_FINGER, THUMB } from '../core/body.js';
import { boundsOfPoints } from '../core/bounds.js';
import { BETWEEN_EYES, facePoint, headFrame } from '../core/head.js';
import type { BoneId, LandmarkId, Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';

export const MEDIAPIPE_33 = [
  'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer', 'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear', 'mouth_left', 'mouth_right',
  'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
  'left_pinky', 'right_pinky', 'left_index', 'right_index', 'left_thumb', 'right_thumb',
  'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
  'left_heel', 'right_heel', 'left_foot_index', 'right_foot_index',
] as const;

export const COCO_17 = [
  'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
  'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
  'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
] as const;

const COCO_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [0, 2], [1, 3], [2, 4], [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
  [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
];

const MEDIAPIPE_EDGES: readonly (readonly [number, number])[] = [
  [0, 2], [0, 5], [2, 7], [5, 8], [9, 10],
  [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [27, 31],
  [24, 26], [26, 28], [28, 30], [28, 32],
];

export const KEYPOINT_FORMATS = ['mediapipe33', 'coco17'] as const;

export type KeypointFormat = (typeof KEYPOINT_FORMATS)[number];

interface Layout {
  readonly names: readonly string[];
  readonly edges: KeypointSet['edges'];
}

const LAYOUTS: Readonly<Record<KeypointFormat, Layout>> = {
  mediapipe33: { names: MEDIAPIPE_33, edges: MEDIAPIPE_EDGES },
  coco17: { names: COCO_17, edges: COCO_EDGES },
};

/** Types do not reach a program in JavaScript, and another layout under the name it asked for would be wrong data. */
const layoutOf = (format: KeypointFormat): Layout => {
  if (KEYPOINT_FORMATS.includes(format)) return LAYOUTS[format];
  throw new Error(`"${String(format)}" is no keypoint format. Known: ${KEYPOINT_FORMATS.join(', ')}`);
};

export interface Keypoint {
  readonly index: number;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KeypointSet {
  readonly format: KeypointFormat;
  readonly space: 'stature' | 'normalized';
  readonly keypoints: readonly Keypoint[];
  readonly edges: readonly (readonly [number, number])[];
}

export interface KeypointOptions {
  /** Emit image coordinates: 0..1 across the pose bounds, y pointing down, z hip-relative. */
  readonly normalize?: boolean;
}

/**
 * The rig has no facial bones, so eyes, ears and mouth are derived from the
 * head bone's frame. They are approximations by construction - honest ones,
 * and enough for a consumer that only needs head orientation.
 * In head-lengths, as `facePoint` takes them: forward, rise, side.
 */
const ON_FACE: Readonly<Record<string, Vec3>> = {
  left_eye: [0.3, 0.12, 0.08],
  left_eye_inner: [BETWEEN_EYES.forward, BETWEEN_EYES.rise, 0.03],
  left_eye_outer: [0.26, 0.12, 0.14],
  right_eye: [0.3, 0.12, -0.08],
  right_eye_inner: [BETWEEN_EYES.forward, BETWEEN_EYES.rise, -0.03],
  right_eye_outer: [0.26, 0.12, -0.14],
  left_ear: [-0.1, 0.06, 0.22],
  right_ear: [-0.1, 0.06, -0.22],
  mouth_left: [0.3, -0.18, 0.09],
  mouth_right: [0.3, -0.18, -0.09],
};

/**
 * Points at a joint or at the end of a bone.
 *
 * MediaPipe defines its hand points as knuckles: "Left pinky #1 knuckle", "Left index #1 knuckle",
 * "Left thumb #2 knuckle" (points 17, 19 and 21, and 18, 20 and 22 on the right; BlazePose paper, appendix,
 * https://arxiv.org/pdf/2006.10204). The names follow the figure's own left and right. The rig has one bone
 * per hand, so the index finger is the end of that bone; thumb and little finger lie on either side of it.
 */
const AT_LANDMARK: Readonly<Record<string, LandmarkId>> = {
  left_shoulder: 'shoulderL',
  right_shoulder: 'shoulderR',
  left_elbow: 'elbowL',
  right_elbow: 'elbowR',
  left_wrist: 'wristL',
  right_wrist: 'wristR',
  left_index: 'handTipL',
  right_index: 'handTipR',
  left_hip: 'hipJointL',
  right_hip: 'hipJointR',
  left_knee: 'kneeL',
  right_knee: 'kneeR',
  left_ankle: 'ankleL',
  right_ankle: 'ankleR',
  left_foot_index: 'toeL',
  right_foot_index: 'toeR',
};

/** Points beside a bone: the bone, and where on it, as `bodyPoint` takes it. */
const ON_BONE: Readonly<Record<string, readonly [BoneId, Vec3]>> = {
  left_pinky: ['handL', LITTLE_FINGER],
  right_pinky: ['handR', LITTLE_FINGER],
  left_thumb: ['handL', THUMB],
  right_thumb: ['handR', THUMB],
  left_heel: ['footL', HEEL],
  right_heel: ['footR', HEEL],
};

const pointFor = (name: string, skeleton: Skeleton): Vec3 => {
  const landmark = AT_LANDMARK[name];
  if (landmark !== undefined) return skeleton.landmarks[landmark];
  const onBone = ON_BONE[name];
  if (onBone !== undefined) return bodyPoint(skeleton.bones[onBone[0]], onBone[1], skeleton.scale);
  const head = headFrame(skeleton);
  if (name === 'nose') return head.nose;
  const onFace = ON_FACE[name];
  if (onFace !== undefined) return facePoint(head, ...onFace);
  throw new Error(`No geometry for keypoint "${name}"`);
};

export const toKeypoints = (
  skeleton: Skeleton,
  format: KeypointFormat,
  options: KeypointOptions = {},
): KeypointSet => {
  const { names, edges } = layoutOf(format);
  const raw = names.map((name) => pointFor(name, skeleton));

  const normalize = options.normalize === true;
  const { minX, maxX, minY, maxY } = boundsOfPoints(raw);
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const hipZ = skeleton.landmarks.hipCenter[2];

  return {
    format,
    space: normalize ? 'normalized' : 'stature',
    edges,
    keypoints: names.map((name, index) => {
      const p = raw[index] as Vec3;
      return {
        index,
        name,
        // Image space is y-down, so normalising also flips that axis; z stays
        // hip-relative and negative toward the camera, as MediaPipe reports it.
        x: normalize ? (p[0] - minX) / span : p[0],
        y: normalize ? 1 - (p[1] - minY) / span : p[1],
        z: normalize ? -(p[2] - hipZ) / span : p[2],
      };
    }),
  };
};
