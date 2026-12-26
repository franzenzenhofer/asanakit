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
  /**
   * What hands can do to the camera. 'all', as without this: turn it, go nearer and move it aside. 'turn' is for a figure
   * on a page that scrolls: the figure keeps its size and place, and the wheel, two fingers, and one finger that starts
   * upward or downward belong to the page. A finger that starts sideways turns the camera, in every direction from then on.
   */
  readonly gestures?: 'all' | 'turn';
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
  /** Let the camera go as near to this figure and as far from it as its size asks for. The camera stays. */
  readonly makeRoomFor: (skeleton: Skeleton) => void;
  /** Take the next step of a glide and tilt the picture. Before every picture and every pick. */
  readonly settle: () => void;
}

/** Longer than a normal lens, so the figure looks much like its 2D drawing, which has no perspective at all. */
const LENS_DEGREES = 38;
const DISTANCE = 2.4;

/** How near the camera comes and how far it goes, and what it sees between: all in statures, because a figure can have any size. */
const NEAREST = 0.4;
const FURTHEST = 8;
const SEEN = { near: 0.01, far: 100 } as const;

const createControls = (camera: PerspectiveCamera, { afterTurn, gestures }: TurnOptions): OrbitControls => {
  const controls = new OrbitControls(camera);
  controls.enableDamping = afterTurn === 'glide';
  controls.dampingFactor = 0.08;
  controls.minDistance = NEAREST;
  controls.maxDistance = FURTHEST;
  controls.minPolarAngle = POLE_GAP;
  controls.maxPolarAngle = Math.PI - POLE_GAP;
  controls.enableZoom = gestures !== 'turn';
  controls.enablePan = gestures !== 'turn';
  return controls;
};

const middleOf = ({ bounds: b }: Skeleton): Vector3 =>
  new Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);

const isSame = (a: OrbitAngles, b: OrbitAngles): boolean => a.azimuth === b.azimuth && a.elevation === b.elevation;

/** The camera at its first place, looking at the middle of the room, and the controls that turn it from there. */
const createCamera = (options: TurnOptions): Pick<Turntable, 'camera' | 'controls'> => {
  const camera = new PerspectiveCamera(LENS_DEGREES, 1, SEEN.near, SEEN.far);
  const controls = createControls(camera, options);
  camera.position.set(0, 0, DISTANCE);
  placeCamera(camera, controls.target, options.camera);
  controls.update();
  return { camera, controls };
};

type CameraAndControls = Pick<Turntable, 'camera' | 'controls'>;

/** The room of the camera, for figures of these scales. */
const setRoom = ({ camera, controls }: CameraAndControls, smallest: number, largest: number): void => {
  controls.minDistance = NEAREST * smallest;
  controls.maxDistance = FURTHEST * largest;
  camera.near = SEEN.near * smallest;
  camera.far = SEEN.far * largest;
  camera.updateProjectionMatrix();
};

/**
 * The camera goes along with what it looks at, so it sees the figure from the same side and as large as before: twice as
 * far from one that is twice as tall.
 */
const createFollower = (parts: CameraAndControls): Pick<Turntable, 'centreOn' | 'makeRoomFor'> => {
  const { camera, controls } = parts;
  /** Of the figure the camera was centred on. */
  let known = 1;
  return {
    centreOn: (skeleton): void => {
      const { scale } = skeleton;
      const away = camera.position.clone().sub(controls.target).multiplyScalar(scale / known);
      controls.target.copy(middleOf(skeleton));
      camera.position.copy(controls.target).add(away);
      setRoom(parts, scale, scale);
      controls.update();
      known = scale;
    },
    makeRoomFor: ({ scale }) => setRoom(parts, Math.min(known, scale), Math.max(known, scale)),
  };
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
    ...createFollower({ camera, controls }),
    settle: (): void => {
      controls.update();
      rollPicture(camera, target, roll);
    },
  };
};
