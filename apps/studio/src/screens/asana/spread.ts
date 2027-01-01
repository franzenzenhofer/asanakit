/** The sheets that an asana of My work can go on to. */
import { usesAsana } from '../../engine/used-in.js';
import { readWork } from '../../engine/work.js';
import { isDeclined, swapsOf, updatesOf, type Replacement } from '../../remix/pins.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';
import type { Spreading } from './everywhere-words.js';

export interface Spread {
  readonly asana: StoredObject;
  readonly spreading: Spreading;
  /** One for each sheet. */
  readonly changes: readonly Replacement[];
}

/** Those that a teacher said no to for this drawing are not asked about again. */
const updates = async (objects: readonly StoredObject[], asana: StoredObject): Promise<readonly Replacement[]> =>
  (await updatesOf(objects, asana)).filter(({ was }) => !isDeclined(was, asana));

/** An original of My work is changed in its own place, and a sheet that has this one already was made so on purpose. */
const swaps = async (objects: readonly StoredObject[], asana: StoredObject): Promise<readonly Replacement[]> => {
  const { document, base } = await readWork('pose', asana);
  const original = document.derivedFrom?.[0]?.id ?? base?.pose.id;
  const isOwn = ({ kind, id, origin }: StoredObject): boolean => kind === 'pose' && id === original && origin === 'made-here';
  if (original === undefined || objects.some(isOwn)) return [];
  return swapsOf(objects.filter((object) => !usesAsana(object, asana.id)), original, asana);
};

/** Undefined when no sheet is behind, and for an asana that the teacher did not make. */
export const spreadOf = async (store: ObjectStore, id: string): Promise<Spread | undefined> => {
  const { objects } = await store.list();
  const asana = objects.find((object) => object.kind === 'pose' && object.id === id);
  if (asana?.origin !== 'made-here') return undefined;
  const updating = await updates(objects, asana);
  if (updating.length > 0) return { asana, spreading: 'update', changes: updating };
  const swapping = await swaps(objects, asana);
  return swapping.length > 0 ? { asana, spreading: 'swap', changes: swapping } : undefined;
};
