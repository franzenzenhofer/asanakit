/** Between the camera of a pose, which is an orbit in degrees, and the camera of the scene, which has a place. */
import { MathUtils, Spherical, type PerspectiveCamera, type Vector3 } from 'three';

/** Where an orbit stands. The roll of a camera is no part of it: turning the figure does not tilt the picture. */
export interface OrbitAngles {
  readonly azimuth: number;
  readonly elevation: number;
}

/**
 * How close, in radians, the camera gets to straight above and straight below. Exactly there it would look along
 * its own up vector and lose its azimuth. This is near enough to be read back as a whole 90 degrees.
 */
export const POLE_GAP = 0.005;

/** Walk the camera around the target, at the distance it has. */
export const placeCamera = (camera: PerspectiveCamera, target: Vector3, angles: OrbitAngles): void => {
  const fromAbove = MathUtils.clamp(MathUtils.degToRad(90 - angles.elevation), POLE_GAP, Math.PI - POLE_GAP);
  const distance = camera.position.distanceTo(target);
  camera.position.setFromSphericalCoords(distance, fromAbove, MathUtils.degToRad(angles.azimuth)).add(target);
};

/** Where the camera stands, in whole degrees, as a pose file says it. */
export const anglesOf = (camera: PerspectiveCamera, target: Vector3): OrbitAngles => {
  const orbit = new Spherical().setFromVector3(camera.position.clone().sub(target));
  return {
    azimuth: Math.round(MathUtils.radToDeg(orbit.theta)),
    elevation: Math.round(90 - MathUtils.radToDeg(orbit.phi)),
  };
};

/**
 * Look at the target and tilt the picture by `roll` degrees. OrbitControls sets its camera upright whenever it
 * moves it, so this comes after it, before every picture and before every pick.
 */
export const rollPicture = (camera: PerspectiveCamera, target: Vector3, roll: number): void => {
  camera.lookAt(target);
  camera.rotateZ(MathUtils.degToRad(-roll));
  camera.updateMatrixWorld();
};
