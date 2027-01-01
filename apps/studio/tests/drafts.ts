import { hashOf } from '../src/engine/membership.js';
import { readWork, sourceOf, writeWork, type Source } from '../src/engine/work.js';
import { newVariation } from '../src/remix/copy.js';
import { draftIdOf, type AsanaDraft, type DraftSource } from '../src/store/draft-record.js';

/** What the editor leaves in the store when somebody bends the left knee to this angle. */
export const draftOf = async (original: Source, knee: number, { isMine, at }: { readonly isMine: boolean; readonly at?: DraftSource['at'] }): Promise<AsanaDraft> => {
  const opened = await readWork('pose', original);
  const start = isMine ? opened : await newVariation(opened);
  const { figure, ...rest } = start.document;
  const document = { ...rest, figure: { ...figure, joints: { ...figure?.joints, shinL: knee }, aim: Object.fromEntries(Object.entries(figure?.aim ?? {}).filter(([bone]) => bone !== 'shinL')) } };
  const source = { id: opened.document.id, hash: await hashOf(original), ...(at === undefined ? {} : { at }) };
  return {
    id: draftIdOf(source), source, name: document.name, start: sourceOf(start), now: { ...sourceOf(start), text: writeWork(document, start.base) },
    changedAt: '2027-01-01T09:00:00.000Z',
  };
};
