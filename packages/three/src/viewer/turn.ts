/** The camera that a finger turns around the figure, and the caller can turn too. It draws nothing itself. */
import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CameraAngles, Skeleton } from '@franzenzenhofer/asanakit-engine';
import { anglesOf, placeCamera, POLE_GAP, rollPicture, type OrbitAngles } from './orbit.js';

export interface TurnOptions {
  /** Where the camera stands at first. */
  readonly camera: CameraAngles;
  /**
   * Whether the camera glides on when the finger lets go of it, or stops at once, as it does without this. A glide is
   * for a camera that only the finger turns: `turnTo` does not end it.
   */
  readonly afterTurn?: 'glide' | 'stop';
  /** The finger turned the camera. Not called for `turnTo`, nor while the angles stay the same. */
  readonly onTurn?: (camera: CameraAngles) => void;
  /** The finger let go of the camera. With 'glide' it still turns a little after this. */
  readonly onTurnEnd?: () => void;
}

export interface Turntable {
  readonly camera: PerspectiveCamera;
  /** Has to be connected to the element that fingers turn, and sends `change` whenever there is a new picture. */
  readonly controls: OrbitControls;
  readonly angles: () => CameraAngles;
  readonly turnTo: (camera: CameraAngles) => void;
  readonly centreOn: (skeleton: Skeleton) => void;
  /** Take the next step of a glide and tilt the picture. Before every picture and every pick. */
  readonly settle: () => void;
}

/** Longer than a normal lens, so the figure looks much like its 2D drawing, which has no perspective at all. */
const LENS_DEGREES = 38;
const DISTANCE = 2.4;

const createControls = (camera: PerspectiveCamera, { afterTurn }: TurnOptions): OrbitControls => {
  const controls = new OrbitControls(camera);
  controls.enableDamping = afterTurn === 'glide';
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.4;
  controls.maxDistance = 8;
  controls.minPolarAngle = POLE_GAP;
  controls.maxPolarAngle = Math.PI - POLE_GAP;
  return controls;
};

const middleOf = ({ bounds: b }: Skeleton): Vector3 =>
  new Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);

const isSame = (a: OrbitAngles, b: OrbitAngles): boolean => a.azimuth === b.azimuth && a.elevation === b.elevation;

/** The camera at its first place, looking at the middle of the room, and the controls that turn it from there. */
const createCamera = (options: TurnOptions): Pick<Turntable, 'camera' | 'controls'> => {
  const camera = new PerspectiveCamera(LENS_DEGREES, 1, 0.01, 100);
  const controls = createControls(camera, options);
  camera.position.set(0, 0, DISTANCE);
  placeCamera(camera, controls.target, options.camera);
  controls.update();
  return { camera, controls };
};

/** The camera goes along with what it looks at, so it sees the figure from the same side and as near as before. */
const centreOn = ({ camera, controls }: Pick<Turntable, 'camera' | 'controls'>, skeleton: Skeleton): void => {
  const step = middleOf(skeleton).sub(controls.target);
  controls.target.add(step);
  camera.position.add(step);
  controls.update();
};

export const createTurntable = (options: TurnOptions): Turntable => {
  const { camera, controls } = createCamera(options);
  const { target } = controls;
  let roll = options.camera.roll;
  let known = anglesOf(camera, target);

  controls.addEventListener('change', () => {
    const now = anglesOf(camera, target);
    if (isSame(now, known)) return;
    known = now;
    options.onTurn?.({ ...now, roll });
  });
  controls.addEventListener('end', () => options.onTurnEnd?.());

  return {
    camera,
    controls,
    angles: () => ({ ...known, roll }),
    turnTo: (to): void => {
      roll = to.roll;
      placeCamera(camera, target, to);
      known = anglesOf(camera, target);
      controls.update();
    },
    centreOn: (skeleton) => centreOn({ camera, controls }, skeleton),
    settle: (): void => {
      controls.update();
      rollPicture(camera, target, roll);
    },
  };
};
