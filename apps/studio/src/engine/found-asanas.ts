import { completeSheet, usedPoseIds, type PoseEntryInput, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { drawableSheet } from './drawable-sheet.js';
import { entriesFor, findPoses, type Found } from './sheet-reading.js';
import { siteVersions } from './versions.js';

/** The asanas of a sheet that is being changed. Each is looked up once, so an edit costs only what is new in it. */
export interface AsanaFinder {
  /** Looks up what this state of the sheet names and nobody has asked for yet. `bases` are those of its variations. */
  readonly learn: (sheet: SheetSpecInput, bases: readonly string[]) => Promise<void>;
  /** The asanas of the steps, by the ids in this state of the sheet, which must have been learned. */
  readonly known: (sheet: SheetSpecInput) => ReadonlyMap<string, Found>;
}

const usedEntries = (sheet: SheetSpecInput): readonly PoseEntryInput[] => {
  const used = new Set(usedPoseIds(sheet));
  return (sheet.poses ?? []).filter(({ id }) => used.has(id));
};

/** The same sheet with the steps that show these asanas. */
const onlyWith = (sheet: SheetSpec, ids: ReadonlySet<string>): SheetSpec => ({
  ...sheet,
  sections: sheet.sections.map((section) => ({ ...section, steps: section.steps.filter(({ pose }) => ids.has(pose)) })),
  poses: entriesFor(sheet, ids),
});

/** An edit makes a new sheet and keeps every entry it does not touch, so the entry itself says what is known already. */
export const createFinder = (versions = siteVersions): AsanaFinder => {
  const all = new WeakMap<PoseEntryInput, Found>();
  const isOpen = (entry: PoseEntryInput): boolean => 'missing' in (all.get(entry) ?? { missing: true });

  const learn = async (sheet: SheetSpecInput, bases: readonly string[]): Promise<void> => {
    const open = usedEntries(sheet).filter(isOpen);
    if (open.length === 0) return;
    const part = onlyWith(completeSheet(sheet), new Set(open.map(({ id }) => id)));
    const found = await findPoses(await drawableSheet(part, bases, versions), { sheet: part, bases, versions });
    for (const entry of open) all.set(entry, found.get(entry.id) as Found);
  };

  const known = (sheet: SheetSpecInput): ReadonlyMap<string, Found> =>
    new Map(usedEntries(sheet).map((entry) => {
      const found = all.get(entry);
      if (found === undefined) throw new Error(`nobody has looked up "${entry.id}" in "${sheet.id}"`);
      return [entry.id, found];
    }));

  return { learn, known };
};
