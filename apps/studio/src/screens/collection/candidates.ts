/** What somebody can put into a collection, and what a search finds it by. */
import { itemKey } from '../../engine/collection-edits.js';
import type { DrawnKind } from '../../engine/documents.js';
import { libraryPoses } from '../../engine/library.js';
import { listWork, type ListedWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import { isTyped, search, type Findings } from '../../engine/search.js';
import { listedSheets } from '../../engine/sheet-sample.js';
import type { Origin } from '../../store/record.js';
import type { MemberWork, Shelves } from './members.js';

type Searched = Pick<ListedWork<unknown>, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'tags'>;

export interface Candidate extends Searched {
  readonly item: { readonly kind: DrawnKind; readonly id: string };
  readonly origin: Origin | 'library';
  /** One of the teacher has its work, for the cover, and one of the Library its figure. */
  readonly picture: { readonly work: MemberWork } | { readonly view: FigureView | undefined };
}

export interface CandidateShelves {
  readonly own: readonly Candidate[];
  readonly library: readonly Candidate[];
}

const bundledOf = (kind: DrawnKind): readonly Candidate[] => {
  if (kind === 'sheet') {
    return listedSheets().map(({ id, name, aliases, tags, sample: [view] }) => ({ id, name, aliases, tags, item: { kind, id }, origin: 'library', picture: { view } }));
  }
  return libraryPoses().map((view) => {
    const { id, name, sanskrit, translation, aliases, tags } = view.pose;
    return { id, name, sanskrit, translation, aliases, tags, item: { kind, id }, origin: 'library', picture: { view } };
  });
};

/** All of one kind. What the teacher has under an id of the Library stands for it, as when it is opened. */
export const candidatesOf = (kind: DrawnKind, { objects, own }: Pick<Shelves, 'objects' | 'own'>): CandidateShelves => ({
  own: objects.filter((object) => object.kind === kind).map((object): Candidate => {
    const work = listWork(object);
    return { ...work, item: { kind, id: object.id }, origin: object.origin, picture: { work } };
  }),
  library: bundledOf(kind).filter(({ item }) => !own.has(itemKey(item))),
});

interface FoundCandidates extends Pick<Findings<Candidate, Candidate>, 'closest'> {
  /** What the teacher has comes first. */
  readonly found: readonly Candidate[];
}

/** Without a search everything is offered: most of what goes into a collection is one's own. */
export const findCandidates = (query: string, shelves: CandidateShelves): FoundCandidates => {
  if (!isTyped(query)) return { found: [...shelves.own, ...shelves.library], closest: [] };
  const { own, library, closest } = search(query, shelves);
  return { found: [...own, ...library], closest };
};
