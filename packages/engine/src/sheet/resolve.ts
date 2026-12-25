import { completeEmbeddedPose, isWhole, type PoseSpec, type SheetSpecInput } from '../format/index.js';

/**
 * Poses by id. A `Map` is one; a caller that keeps its poses as text can read each one when it is asked for. They are
 * whole poses; only who looks for the base of a variation has a shelf of `AnyPose`.
 */
export type PoseShelf<Pose = PoseSpec> = Pick<ReadonlyMap<string, Pose>, 'has' | 'get'>;

/** Where a pose comes from that a document names and does not carry. */
export interface PoseSources<Pose = PoseSpec> {
  /** The caller's own poses. They win over the library. */
  readonly own?: PoseShelf<Pose>;
  readonly library?: PoseShelf<Pose>;
}

export type PoseFinder<Pose = PoseSpec> = (id: string) => Pose | undefined;

/** Reads each pose once and gives the same object every time, so a caller can keep what it made from a pose by that object. */
const once = <Pose>(find: PoseFinder<Pose>): PoseFinder<Pose> => {
  const known = new Map<string, Pose | undefined>();
  return (id) => {
    if (!known.has(id)) known.set(id, find(id));
    return known.get(id);
  };
};

/** Looks in the caller's own poses, then in the library. */
export const poseFinder = <Pose = PoseSpec>({ own, library }: PoseSources<Pose>): PoseFinder<Pose> =>
  once((id) => own?.get(id) ?? library?.get(id));

/** The poses a sheet carries whole, with their defaults. A step means one of these and no other, whoever opens the sheet. */
export const carriedPoses = ({ poses = [] }: Pick<SheetSpecInput, 'poses'>): PoseFinder => {
  const whole = new Map(poses.filter(isWhole).map((pose) => [pose.id, pose]));
  return once((id) => {
    const pose = whole.get(id);
    return pose === undefined ? undefined : completeEmbeddedPose(pose);
  });
};
