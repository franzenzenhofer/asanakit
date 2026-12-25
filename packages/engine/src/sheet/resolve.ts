import { embeddedPoseSchema, type PoseSpec, type SectionSpec, type SheetSpecInput } from '../format/index.js';

/** Poses by id. A `Map` is one; a caller that keeps its poses as text can read each one when it is asked for. */
export type PoseShelf = Pick<ReadonlyMap<string, PoseSpec>, 'has' | 'get'>;

/** Where the poses come from that a document names but does not carry. */
export interface PoseSources {
  /** The caller's own poses. They win over the library. */
  readonly own?: PoseShelf;
  readonly library?: PoseShelf;
}

export interface FoundPose {
  readonly from: 'inline' | 'own' | 'library';
  readonly pose: PoseSpec;
}

export type PoseFinder = (id: string) => FoundPose | undefined;

const onShelf = (from: 'own' | 'library', shelf: PoseShelf | undefined, id: string): FoundPose | undefined => {
  const pose = shelf?.get(id);
  return pose === undefined ? undefined : { from, pose };
};

/**
 * The one answer to "which pose does this id mean": the poses the document itself
 * carries, then the caller's own, then the library. A document that brings a pose along
 * means exactly that one, whoever opens it. Of two inline poses with one id the last counts.
 *
 * It gives the same object every time it is asked for the same id, so a caller can keep
 * what it made from a pose, such as a picture, by that object.
 */
export const poseFinder = (inline: SheetSpecInput['poses'], { own, library }: PoseSources): PoseFinder => {
  const carried = new Map((inline ?? []).map((pose) => [pose.id, pose]));
  const known = new Map<string, FoundPose | undefined>();

  const find: PoseFinder = (id) => {
    const pose = carried.get(id);
    if (pose !== undefined) return { from: 'inline', pose: embeddedPoseSchema.parse(pose) };
    return onShelf('own', own, id) ?? onShelf('library', library, id);
  };

  return (id) => {
    if (!known.has(id)) known.set(id, find(id));
    return known.get(id);
  };
};

/** The part of a section that is needed to find its poses, whether defaults are filled in or not. */
export interface NamedSteps {
  readonly name: string;
  readonly steps: readonly Pick<SectionSpec['steps'][number], 'pose'>[];
}

/** A step that names a pose nobody knows. */
export interface MissingPose {
  readonly section: string;
  /** Counted from 1 inside its section, as a person counts. */
  readonly step: number;
  readonly pose: string;
}

/** Every step whose pose does not exist, in practice order. */
export const missingPoses = (sections: readonly NamedSteps[], find: PoseFinder): MissingPose[] =>
  sections.flatMap(({ name, steps }) =>
    steps.flatMap(({ pose }, index) => (find(pose) === undefined ? [{ section: name, step: index + 1, pose }] : [])));

export const describeMissing = ({ section, step, pose }: MissingPose): string =>
  `${section}, step ${step}: unknown pose "${pose}"`;
