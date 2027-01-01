import { DEFAULT_STYLE_ID, type PoseSpec, projectLandmarks, type RenderOptions, setOnFloor, type Skeleton, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';

/** How many units of the picture one unit of the room is, for a pose drawn as a body: measured between the crown and the joint that is seen farthest from it. */
export const unitsPerStature = (pose: PoseSpec, options: RenderOptions, skeleton: Skeleton = solvePose(pose)): number => {
  const places = projectLandmarks(pose, { ...options, skeleton });
  const { landmarks } = setOnFloor(skeleton, STYLES[options.style ?? DEFAULT_STYLE_ID]);
  const scales = (Object.keys(places) as (keyof typeof places)[]).map((id) => {
    const [dx, dy, depth] = [places[id].x - places.headTop.x, places[id].y - places.headTop.y, places[id].depth - places.headTop.depth];
    const inRoom = Math.hypot(...landmarks[id].map((value, axis) => value - (landmarks.headTop[axis] as number)));
    const seen = Math.sqrt(Math.max(inRoom ** 2 - depth ** 2, 0));
    return { seen, scale: Math.hypot(dx, dy) / seen };
  });
  return scales.reduce((best, one) => (one.seen > best.seen ? one : best)).scale;
};
