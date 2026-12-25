import {
  canonicalSheet, completeSheet, usedPoseIds,
  type ContentHash, type HistoryField, type PoseSpec, type SectionSpec, type SheetSpec, type SheetSpecInput, type StepSpec,
} from '../format/index.js';
import { knownEntries } from './known-entry.js';
import type { StepPlace } from './ops.js';
import { inCommon, pairSections, pairSteps, type Pairs, type ReadSection, type ReadStep } from './pairs.js';

/** What a sheet says itself. Its sections and steps are compared one by one, and a pose is a field of the steps that show it. */
export type SheetFields = Omit<SheetSpec, 'asanakit' | 'kind' | 'sections' | 'poses' | HistoryField>;
export type SectionFields = Omit<SectionSpec, 'steps' | HistoryField>;
/** `pose` is the id together with the content the sheet has under it. */
export type StepFields = Omit<StepSpec, 'pose'> & { readonly pose: { readonly id: string; readonly hash: ContentHash } };

/** A field that says something else. Values have their defaults filled in; `undefined` is a field that is not there. */
export type FieldChange<Fields> = {
  [Field in keyof Fields]-?: { readonly type: 'changed'; readonly field: Field; readonly before: Fields[Field]; readonly after: Fields[Field] };
}[keyof Fields];

/** `from` is a place in the first sheet, `to` one in the second. */
export type PartDifference<Place, Fields> =
  | { readonly type: 'added'; readonly to: Place }
  | { readonly type: 'removed'; readonly from: Place }
  | { readonly type: 'moved'; readonly from: Place; readonly to: Place }
  | ({ readonly from: Place; readonly to: Place } & FieldChange<Fields>);

/** The place of a section is its index. */
export type SheetDifference =
  | ({ readonly of: 'sheet' } & FieldChange<SheetFields>)
  | ({ readonly of: 'section' } & PartDifference<number, SectionFields>)
  | ({ readonly of: 'step' } & PartDifference<StepPlace, StepFields>);

type Values = Readonly<Record<string, unknown>>;

/** The same fields twice: in the form that is hashed, which decides, and as the sheet has them, which is told. */
interface Told {
  readonly hashed: Values;
  readonly told: Values;
}

type Step = ReadStep & Told & { readonly place: StepPlace };
type Section = ReadSection<Step> & Told & { readonly place: number };
type Part = Told & { readonly place: unknown };

/** Every field in the order of the format. A new field does not compile until it is here. */
type Fields<Of> = { readonly [Field in keyof Of]-?: true };
const SHEET_FIELDS: Fields<SheetFields> = { id: true, name: true, description: true, footer: true, print: true, startSide: true };
const SECTION_FIELDS: Fields<SectionFields> = { name: true, repeat: true };
const STEP_FIELDS: Fields<StepFields> = { pose: true, label: true, breath: true, count: true, seconds: true, side: true, note: true, camera: true };

const changes = (fields: object, a: Told, b: Told): object[] =>
  Object.keys(fields).filter((field) => JSON.stringify(a.hashed[field]) !== JSON.stringify(b.hashed[field]))
    .map((field) => ({ type: 'changed', field, before: a.told[field], after: b.told[field] }));

/** The hashed form of a sheet, which leaves out an empty list. */
type HashedSheet = Values & { readonly sections?: readonly (Values & { readonly steps: readonly Values[] })[] };

const readSheet = async (sheet: SheetSpecInput, atHand: readonly PoseSpec[]): Promise<Told & { readonly sections: readonly Section[] }> => {
  const known = await knownEntries(sheet, new Set(usedPoseIds(sheet)), atHand);
  const pins = new Map(known.map(({ entry: { id }, hash }) => [id, { id, hash }]));
  // This also refuses a step whose pose is not in the list.
  const told = completeSheet({ ...sheet, poses: [...pins.values()] });
  const hashed = JSON.parse(canonicalSheet(sheet, [])) as HashedSheet;
  const sections = (hashed.sections ?? []).map((section, index): Section => {
    const steps = section.steps.map((step, number): Step => {
      const own = told.sections[index]?.steps[number] as StepSpec;
      const pose = pins.get(own.pose);
      const withPose = { ...step, pose };
      return { hashed: withPose, told: { ...own, pose }, pose: own.pose, content: JSON.stringify(withPose), place: { section: index, step: number } };
    });
    const content = JSON.stringify({ ...section, steps: steps.map((step) => step.content) });
    return { hashed: section, told: told.sections[index] as SectionSpec, name: String(section['name']), content, steps, place: index };
  });
  return { hashed, told, sections };
};

/** The parts that stand in another order. As few as possible: one that went to the front did not move all others. */
const outOfOrder = <T>(a: readonly T[], b: readonly T[], pairs: Pairs<T>): T[] => {
  const kept = new Set(inCommon(a, b, (x, y) => pairs.get(x) === y).map(([x]) => x));
  const there = new Set(b);
  return a.filter((x) => !kept.has(x) && there.has(pairs.get(x) as T));
};

/** Two lists of parts, and what happened to the parts: first what is gone, then the others in the order of the second sheet. */
interface Compared<T> {
  readonly a: readonly T[];
  readonly b: readonly T[];
  readonly pairs: Pairs<T>;
  readonly moved: ReadonlySet<T>;
}

const partDifferences = <T extends Part>({ a, b, pairs, moved }: Compared<T>, fields: object): object[] => {
  const cameFrom = new Map([...pairs].map(([x, y]) => [y, x]));
  return [
    ...a.filter((x) => !pairs.has(x)).map(({ place }) => ({ type: 'removed', from: place })),
    ...b.flatMap((y): object[] => {
      const x = cameFrom.get(y);
      if (x === undefined) return [{ type: 'added', to: y.place }];
      const places = { from: x.place, to: y.place };
      return [...(moved.has(x) ? [{ type: 'moved', ...places }] : []), ...changes(fields, x, y).map((change) => ({ ...places, ...change }))];
    }),
  ];
};

const compareSteps = (a: readonly Section[], b: readonly Section[], sections: Pairs<Section>): Compared<Step> => {
  const pairs = pairSteps(a, b, sections as Pairs<ReadSection<Step>>);
  const stayed = [...sections].flatMap(([x, y]) => x.steps.filter((step) => y.steps.includes(pairs.get(step) as Step)));
  const moved = new Set([...pairs.keys()].filter((step) => !stayed.includes(step)));
  sections.forEach((y, x) => outOfOrder(x.steps, y.steps, pairs).forEach((step) => moved.add(step)));
  // A section that is new or gone says so for its steps too.
  const known = new Set([...sections].flat());
  const stepsOf = (all: readonly Section[], partners: ReadonlySet<Step>): Step[] =>
    all.flatMap((section) => section.steps.filter((step) => known.has(section) || partners.has(step)));
  return { a: stepsOf(a, new Set(pairs.keys())), b: stepsOf(b, new Set(pairs.values())), pairs, moved };
};

/**
 * What is different in the second sheet, as data: its own fields, then its sections, then its steps. The list is empty
 * exactly when both have the same `contentHash`, so nothing is listed that the hash does not count.
 *
 * A step whose pose was swapped is changed in its field `pose`, and so is one whose pose has another content under the same
 * id; `diffPoses` tells what is different in it. The steps of an added or a removed section are not listed one by one. What moved
 * and changed has an entry for each. `atHand` has to hold the base of every variation that its sheet does not carry.
 */
export const diffSheets = async (a: SheetSpecInput, b: SheetSpecInput, atHand: readonly PoseSpec[] = []): Promise<SheetDifference[]> => {
  const [before, after] = await Promise.all([readSheet(a, atHand), readSheet(b, atHand)]);
  const pairs = pairSections(before.sections, after.sections);
  const sections = { a: before.sections, b: after.sections, pairs, moved: new Set(outOfOrder(before.sections, after.sections, pairs)) };
  const of = (what: SheetDifference['of'], differences: readonly object[]): object[] => differences.map((difference) => ({ of: what, ...difference }));
  return [
    ...of('sheet', changes(SHEET_FIELDS, before, after)),
    ...of('section', partDifferences(sections, SECTION_FIELDS)),
    ...of('step', partDifferences(compareSteps(before.sections, after.sections, pairs), STEP_FIELDS)),
  ] as SheetDifference[];
};
