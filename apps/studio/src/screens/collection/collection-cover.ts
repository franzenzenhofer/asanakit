import type { CollectionItem } from '../../engine/collection-edits.js';
import { libraryPose, librarySheet } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import { libraryHash } from '../../engine/received.js';
import type { FigureView } from '../../engine/render.js';
import { sheetCover } from '../../engine/sheet-cover.js';
import type { Source } from '../../engine/work.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';

const asanaFigure = (id: string, own: StoredObject | undefined): FigureView | undefined => {
  if (own === undefined) return libraryPose(id);
  const { pose } = listWork(own);
  return pose && { pose, hash: own.hash };
};

const sheetFigure = async (sheet: Source | undefined): Promise<FigureView | undefined> => {
  const cover = sheet && await sheetCover(sheet);
  return typeof cover === 'string' ? undefined : cover;
};

const figureOf = async ({ kind, id, hash }: CollectionItem): Promise<FigureView | undefined> => {
  const answer = await answerFrom(async () => (await objectStore()).read(kind, id));
  // A damaged one has no figure, and the next item is asked.
  if ('fault' in answer) return undefined;
  const own = answer.value;
  if (hash !== undefined && hash !== (own?.hash ?? await libraryHash({ kind, id }))) return undefined;
  return kind === 'pose' ? asanaFigure(id, own) : sheetFigure(own ?? librarySheet(id));
};

/** The first figure that anything in the collection has. Undefined when nothing in it can be drawn on this device. */
export const collectionCover = async (items: readonly CollectionItem[]): Promise<FigureView | undefined> => {
  for (const item of items) {
    const figure = await figureOf(item);
    if (figure !== undefined) return figure;
  }
  return undefined;
};
