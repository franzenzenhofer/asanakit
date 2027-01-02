/** Asanas by family, for a list that nobody could read from one end to the other. */
import { libraryPoses, type HashedPose } from './library.js';

interface Filed {
  readonly pose: { readonly family?: string | undefined };
}

export interface Family<Asana> {
  /** As the format writes it. Undefined for the asanas that say none. */
  readonly id: string | undefined;
  readonly asanas: readonly Asana[];
}

/** In the order in which the first asana of each family comes. Those without one are last. */
export const familiesOf = <Asana extends Filed>(asanas: readonly Asana[]): readonly Family<Asana>[] => {
  const ids = [...new Set(asanas.map(({ pose: { family } }) => family))];
  const ordered = [...ids.filter((id) => id !== undefined), ...ids.filter((id) => id === undefined)];
  return ordered.map((id) => ({ id, asanas: asanas.filter(({ pose: { family } }) => family === id) }));
};

const families = familiesOf(libraryPoses());

export const libraryFamilies = (): readonly Family<HashedPose>[] => families;
