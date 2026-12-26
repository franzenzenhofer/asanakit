/** Sheets that show an asana, and another one in its place at every step. */
import { usedPoseIds } from '@franzenzenhofer/asanakit-engine';
import { swapAsana, type PickableAsana } from './sheet-edits.js';
import { readWork, writeWork, type Source } from './work.js';
import { checkedDocument } from './documents.js';

/** Whether a step of this sheet shows the asana with this id. */
export const usesAsana = ({ text }: Source, id: string): boolean => {
  const document = checkedDocument(text);
  return document.kind === 'sheet' && usedPoseIds(document).includes(id);
};

/** `asana` in the place of the one with this id, wherever the sheet shows that. */
export const swappedEverywhere = async (source: Source, id: string, asana: PickableAsana): Promise<Source> => {
  const { document, bases = [] } = await readWork('sheet', source);
  const { sections = [] } = document;
  const places = sections.flatMap(({ steps }, section) => steps.flatMap(({ pose }, step) => (pose === id ? [{ section, step }] : [])));
  return { text: writeWork(await swapAsana(document, places, { asana, bases })), bases: [...bases, ...(asana.base === undefined ? [] : [asana.base])] };
};
