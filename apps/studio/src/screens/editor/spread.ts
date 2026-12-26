/** The sheets that a change of an asana can go on to. */
import { sheetsWith, swapsOf, updatesOf, type Replacement } from '../../remix/pins.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import type { Spreading } from './everywhere-words.js';
import type { AsanaWork } from './open-work.js';

export interface Spread {
  readonly asana: StoredObject;
  readonly spreading: Spreading;
  /** One for each sheet. */
  readonly changes: readonly Replacement[];
}

export const spreadingOf = ({ original: { isOwn } }: AsanaWork): Spreading => (isOwn ? 'update' : 'swap');

/** How many sheets show the asana that was opened. */
export const countSheets = async ({ original: { id } }: AsanaWork): Promise<number> =>
  sheetsWith((await (await objectStore()).list()).objects, id).length;

/** `asana` is what the store has of the work. It holds no change when the asana is what it was. */
export const spreadOf = async (work: AsanaWork, asana: StoredObject): Promise<Spread> => {
  const { original } = work;
  const spreading = spreadingOf(work);
  if (asana.hash === original.hash) return { asana, spreading, changes: [] };
  const { objects } = await (await objectStore()).list();
  return { asana, spreading, changes: await (original.isOwn ? updatesOf(objects, asana) : swapsOf(objects, original.id, asana)) };
};
