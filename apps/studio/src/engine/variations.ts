/** Which asanas are variations of one another. A file says it with `extends`, one level deep, so all of them have one base. */
import { baseIdOf } from './documents.js';
import { bundledLibrary, libraryPose, type HashedPose } from './library.js';
import type { FigureView } from './render.js';

/** Which asana, and what it is a variation of. */
export interface Kin {
  readonly id: string;
  /** Undefined for one that is written whole. */
  readonly baseId: string | undefined;
}

export interface Related extends Kin {
  readonly view: FigureView;
  readonly origin: 'library' | 'made-here' | 'received';
}

/** The bundled asanas. */
export const BUNDLED: readonly Related[] = [...bundledLibrary().posesAsWritten.values()].map((written) =>
  ({ id: written.id, baseId: baseIdOf(written), view: libraryPose(written.id) as HashedPose, origin: 'library' }));

/** The other asanas with the same base, and before them the base itself. The asana need not be among them. */
export const kinOf = <One extends Kin>({ id, baseId }: Kin, all: readonly One[]): readonly One[] => {
  const root = baseId ?? id;
  return [
    ...all.filter((asana) => asana.id === root && asana.id !== id),
    ...all.filter((asana) => asana.baseId === root && asana.id !== id),
  ];
};

/** An own asana takes the place of a bundled one with its id. */
export const variationsOf = (id: string, own: readonly Related[], bundled = BUNDLED): readonly Related[] => {
  const ownIds = new Set(own.map((asana) => asana.id));
  const all = [...bundled.filter((asana) => !ownIds.has(asana.id)), ...own];
  return kinOf({ id, baseId: all.find((asana) => asana.id === id)?.baseId }, all);
};
