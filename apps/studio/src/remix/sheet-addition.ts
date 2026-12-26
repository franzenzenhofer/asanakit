/** "Add to sheet": an asana goes into a sheet that nobody has open. The store does the changes that are made here. */
import type { Settings } from '../engine/settings.js';
import { addAsana, type Addition } from '../engine/sheet-edits.js';
import { readWork, writeWork } from '../engine/work.js';
import type { Change } from '../store/change.js';
import type { StoredObject } from '../store/record.js';
import { newSheet } from './new-sheet.js';

/** An asana, with the angle it was turned to. */
export type Addable = Pick<Addition, 'asana' | 'camera'>;

type Added = Extract<Change, { readonly do: 'add' | 'replace' | 'amend' }>;

/** Puts it at the end of the last section of an own sheet, or into a new one when there is no `was`. Only that asks for the settings. */
export const additionTo = async (was: StoredObject | undefined, { asana, ...seen }: Addable, settings: () => Promise<Settings>): Promise<Added> => {
  const { document, bases = [] } = was === undefined ? newSheet(await settings()) : await readWork('sheet', was);
  const section = Math.max(0, (document.sections ?? []).length - 1);
  const next = await addAsana(document, { ...seen, section, asana, bases });
  const draft = { text: writeWork(next), origin: 'made-here', bases: [...bases, ...(asana.base === undefined ? [] : [asana.base])] } as const;
  return was === undefined ? { do: 'add', ...draft } : { do: 'replace', was, ...draft };
};

/** Undo: the sheet says again what it said before, letter by letter. One that was made for the asana had nothing else in it. */
export const withoutAddition = (was: StoredObject | undefined, now: StoredObject): Change => {
  if (was === undefined) return { do: 'erase', was: now };
  const { text, origin, bases = [] } = was;
  return { do: 'amend', was: now, text, origin, bases };
};
