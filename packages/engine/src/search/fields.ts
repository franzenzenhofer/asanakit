import type { PoseSpec } from '../format/index.js';
import { spellingsOf, type Spellings } from './spelling.js';

/** What a pose is found by. */
export type SearchablePose = Pick<PoseSpec, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'tags'>;

/** A name as it is written, with the ways it is compared. */
export interface WrittenName {
  readonly name: string;
  readonly spellings: Spellings;
}

export interface Fields {
  /** `name`, `sanskrit` and `aliases`. */
  readonly written: readonly WrittenName[];
  /** The same, and the id. */
  readonly names: readonly Spellings[];
  /** `translation`, `family` and `tags`. */
  readonly others: readonly Spellings[];
}

/** A pose is never changed in place, so its folded names stay true, and only the first key stroke folds them. */
const folded = new WeakMap<SearchablePose, Fields>();

const fold = ({ id, name, sanskrit, translation, aliases, family, tags }: SearchablePose, spell: (text: string) => Spellings): Fields => {
  const written = [name, ...(sanskrit === undefined ? [] : [sanskrit]), ...aliases].map((text) => ({ name: text, spellings: spell(text) }));
  return {
    written,
    names: [...written.map(({ spellings }) => spellings), spell(id)],
    others: [translation, family, ...tags].flatMap((text) => (text === undefined ? [] : [spell(text)])),
  };
};

/** A pose with what it is found by. */
export interface Folded<P extends SearchablePose> {
  readonly pose: P;
  readonly fields: Fields;
}

/** Copies of a pose share its names and tags, so every text is folded once for all of them. */
export const foldAll = <P extends SearchablePose>(poses: readonly P[]): readonly Folded<P>[] => {
  const spelled = new Map<string, Spellings>();
  const spell = (text: string): Spellings => {
    const spellings = spelled.get(text) ?? spellingsOf(text);
    spelled.set(text, spellings);
    return spellings;
  };
  return poses.map((pose) => {
    const fields = folded.get(pose) ?? fold(pose, spell);
    folded.set(pose, fields);
    return { pose, fields };
  });
};
