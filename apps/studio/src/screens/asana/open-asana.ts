import { libraryAsana, libraryPose } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import { bundledAsana, ownAsana, type PickableAsana } from '../../engine/sheet-edits.js';
import type { Source } from '../../engine/work.js';
import type { Answer } from '../../store/follow.js';
import type { Origin, StoredObject } from '../../store/record.js';

/** An asana that is open, wherever it comes from. */
export interface OpenAsana {
  readonly origin: Origin | 'library';
  readonly view: FigureView;
  /** What a copy is made from. */
  readonly source: Source;
  /** What a sheet takes. */
  readonly pick: PickableAsana;
  /** What it was made from. */
  readonly parent?: { readonly id: string; readonly name: string };
}

const bundled = (id: string): OpenAsana | undefined => {
  const [view, source] = [libraryPose(id), libraryAsana(id)];
  return view && source && { origin: 'library', view, source, pick: bundledAsana(view) };
};

const storedAsana = (object: StoredObject): OpenAsana => {
  const { pose, from, fromId } = listWork(object);
  if (pose === undefined) throw new Error(`"${object.id}" is no asana`);
  const parent = from === undefined || fromId === undefined ? {} : { parent: { id: fromId, name: from } };
  return { origin: object.origin, view: { pose, hash: object.hash }, source: object, pick: ownAsana(object), ...parent };
};

/**
 * What the store said when it was asked for this id; undefined while it has not answered. An own asana goes before one of the
 * library, and a damaged one is never replaced by it. The library needs no store.
 */
export const openAsana = (id: string, answer: Answer<StoredObject | undefined> | undefined): OpenAsana | undefined => {
  if (answer === undefined) return bundled(id);
  if ('fault' in answer) return answer.fault.code === 'unreadable' ? undefined : bundled(id);
  return answer.value === undefined ? bundled(id) : storedAsana(answer.value);
};

/** With the style of the settings, for 3D and for the files too, which are no `Figure`. Without one the asana has none either, and nothing is drawn. */
export const inStyle = (asana: OpenAsana | undefined, style: FigureView['style']): OpenAsana | undefined =>
  (asana === undefined || style === undefined ? asana : { ...asana, view: { ...asana.view, style } });
