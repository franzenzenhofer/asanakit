/** Which asanas are variations of one another. A file says it with `extends`, one level deep, so all of them have one base. */
import { baseIdOf } from './documents.js';
import { bundledLibrary, libraryPose, type HashedPose } from './library.js';
import type { FigureView } from './render.js';

/** An asana, and what it is a variation of. */
export interface Related {
  readonly id: string;
  /** Undefined for one that is written whole. */
  readonly baseId: string | undefined;
  readonly view: FigureView;
  readonly origin: 'library' | 'made-here' | 'received';
}

/** The bundled asanas. */
export const BUNDLED: readonly Related[] = [...bundledLibrary().posesAsWritten.values()].map((written) =>
  ({ id: written.id, baseId: baseIdOf(written), view: libraryPose(written.id) as HashedPose, origin: 'library' }));

/** The other asanas with the same base, and before them the base itself. An own asana takes the place of a bundled one with its id. */
export const variationsOf = (id: string, own: readonly Related[], bundled = BUNDLED): readonly Related[] => {
  const ownIds = new Set(own.map((asana) => asana.id));
  const all = [...bundled.filter((asana) => !ownIds.has(asana.id)), ...own];
  const root = all.find((asana) => asana.id === id)?.baseId ?? id;
  return [
    ...all.filter((asana) => asana.id === root && asana.id !== id),
    ...all.filter((asana) => asana.baseId === root && asana.id !== id),
  ];
};
