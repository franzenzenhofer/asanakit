/** What is different between two versions of an asana or a sheet, in words. Every line says it of the second one, `theirs`. */
import {
  completePose, completeSheet, diffPoses, diffSheets, isPin, jointName, parsePose,
  type ComparedFields, type PoseDifference, type SectionSpec, type SheetDifference, type SheetFields, type SheetSpec, type StepFields, type StepPlace, type StepSpec,
} from '@franzenzenhofer/asanakit-engine';
import { itemCounts, itemKey, type CollectionItem } from './collection-edits.js';
import { checkedCollection, checkedDocument } from './documents.js';
import { bundledLibrary } from './library.js';
import { readWork, type Source } from './work.js';

/** Whoever chooses between two wants the gist, and not a page of names. */
const MOST_NAMES = 4;

const listed = (names: readonly string[]): string => {
  const more = names.length - MOST_NAMES;
  return `${names.slice(0, MOST_NAMES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
};

/** One line, or none when there is nothing to list. */
const line = (what: string, names: readonly string[]): string[] => (names.length === 0 ? [] : [`${what}: ${listed([...new Set(names)])}`]);

const nameLine = (difference: { readonly before: unknown; readonly after: unknown } | undefined): string[] =>
  (difference === undefined ? [] : [`The name is '${String(difference.after)}' and not '${String(difference.before)}'`]);

/** The id is the same, or nobody would compare the two, and the name has a line of its own. */
type OtherFields<Fields> = { readonly [Field in Exclude<keyof Fields, 'id' | 'name'>]-?: string };

const POSE_WORDS: OtherFields<ComparedFields> = {
  sanskrit: 'Sanskrit name', translation: 'translation', aliases: 'other names', family: 'family', difficulty: 'difficulty', description: 'description',
  tags: 'tags', breath: 'breath', drishti: 'gaze', cues: 'cues', shows: 'side', contact: 'contact with the floor', expect: 'checks', props: 'props',
  annotations: 'marks on the figure', muscles: 'muscles', camera: 'view', counterposes: 'counterposes', cautions: 'cautions',
  modifications: 'easier ways', references: 'books', source: 'source', 'figure.grounded': 'height above the floor', 'figure.root.position': 'place in the room', 'figure.root.scale': 'size',
};

const SHEET_WORDS: OtherFields<SheetFields> = {
  description: 'description', footer: 'footer', print: 'print settings', startSide: 'side to start with',
};

const STEP_WORDS: { readonly [Field in keyof StepFields]-?: string } = {
  pose: 'asana', label: 'name', breath: 'breath', count: 'breaths', seconds: 'seconds', side: 'side', note: 'note', camera: 'view',
};

const wordsFor = (words: Readonly<Record<string, string>>, fields: readonly string[]): string[] =>
  fields.flatMap((field) => words[field] ?? []);

/** By how much each joint differs. A turn has up to three angles, and the largest says the most. */
const jointLines = (differences: readonly PoseDifference[]): string[] => {
  const turns = new Map<string, number>();
  for (const difference of differences) {
    if (difference.type !== 'joint') continue;
    const name = jointName(difference.bone, difference.channel);
    turns.set(name, Math.max(turns.get(name) ?? 0, Math.abs(difference.after - difference.before)));
  }
  const names = [...turns].toSorted(([, one], [, other]) => other - one)
    .map(([name, degrees]) => `${name} by ${degrees < 1 ? 'less than 1 degree' : `${Math.round(degrees)} degree${Math.round(degrees) === 1 ? '' : 's'}`}`);
  return line('Bent or turned another way', names);
};

const poseLines = (differences: readonly PoseDifference[]): string[] => {
  const fields = differences.filter((difference) => difference.type === 'field');
  return [
    ...nameLine(fields.find(({ field }) => field === 'name')),
    ...(differences.some(({ type }) => type === 'turn') ? ['The whole figure is turned another way'] : []),
    ...jointLines(differences),
    ...line('Also different', wordsFor(POSE_WORDS, fields.map(({ field }) => field))),
  ];
};

const sectionAt = ({ sections }: SheetSpec, index: number): SectionSpec => sections[index] as SectionSpec;

const stepName = (sheet: SheetSpec, { section, step }: StepPlace): string => {
  const { pose, label } = sectionAt(sheet, section).steps[step] as StepSpec;
  const entry = sheet.poses.find(({ id }) => id === pose);
  const own = entry === undefined || isPin(entry) ? undefined : entry.name;
  return label ?? own ?? bundledLibrary().poses.get(pose)?.name ?? pose;
};

type PartOf<Of> = Extract<SheetDifference, { readonly of: Of }>;

/** The sections, or the steps, that were added, taken out, moved or changed. */
const partLines = <Place,>(
  word: string, parts: readonly (PartOf<'section'> | PartOf<'step'>)[], nameOf: (side: 'mine' | 'theirs', place: Place) => string,
): string[] => {
  const names = (type: 'added' | 'removed' | 'moved' | 'changed'): string[] =>
    parts.filter((part) => part.type === type).map((part) => ('to' in part ? nameOf('theirs', part.to as Place) : nameOf('mine', part.from as Place)));
  return [
    ...line(`${word} added`, names('added')), ...line(`${word} missing`, names('removed')),
    ...line(`${word} in another place`, names('moved')), ...line(`${word} changed`, names('changed')),
  ];
};

const isOf = <Of extends SheetDifference['of']>(of: Of) => (difference: SheetDifference): difference is PartOf<Of> => difference.of === of;

const sheetLines = (differences: readonly SheetDifference[], sheets: { readonly mine: SheetSpec; readonly theirs: SheetSpec }): string[] => {
  const own = differences.filter(isOf('sheet'));
  const steps = differences.filter(isOf('step'));
  return [
    ...nameLine(own.find(({ field }) => field === 'name')),
    ...partLines<number>('Sections', differences.filter(isOf('section')), (side, index) => sectionAt(sheets[side], index).name),
    ...partLines<StepPlace>('Steps', steps, (side, place) => stepName(sheets[side], place)),
    ...line('In these steps', wordsFor(STEP_WORDS, steps.flatMap((step) => (step.type === 'changed' ? [step.field] : [])))),
    ...line('Also different', wordsFor(SHEET_WORDS, own.map(({ field }) => field))),
  ];
};

const countedLine = (what: string, items: readonly CollectionItem[]): string[] => {
  const { sheets, asanas } = itemCounts({ items: [...items] });
  const counted = [[sheets, 'sheet'], [asanas, 'asana']] as const;
  return line(what, counted.flatMap(([count, word]) => (count === 0 ? [] : [`${count} ${word}${count === 1 ? '' : 's'}`])));
};

/** The items are only ids here, so they are counted and not named. */
const collectionLines = (mine: ReturnType<typeof checkedCollection>, theirs: ReturnType<typeof checkedCollection>): string[] => {
  const [here, there] = [mine, theirs].map(({ items }) => new Map(items.map((item) => [itemKey(item), item])));
  const notIn = (items: readonly CollectionItem[], other: ReadonlyMap<string, CollectionItem> | undefined): readonly CollectionItem[] => items.filter((item) => !other?.has(itemKey(item)));
  const both = theirs.items.filter((item) => here?.has(itemKey(item)));
  const order = mine.items.filter((item) => there?.has(itemKey(item))).map(itemKey);
  return [
    ...nameLine(mine.name === theirs.name ? undefined : { before: mine.name, after: theirs.name }),
    ...countedLine('Added', notIn(theirs.items, here)), ...countedLine('Missing', notIn(mine.items, there)),
    ...countedLine('In another version', both.filter((item) => here?.get(itemKey(item))?.hash !== item.hash)),
    ...(both.every((item, index) => itemKey(item) === order[index]) ? [] : ['The order is another one']),
    ...line('Also different', mine.description === theirs.description ? [] : ['description']),
  ];
};

/** For two texts of one kind that were checked before. */
export const differencesBetween = async (mine: Source, theirs: Source): Promise<readonly string[]> => {
  const { kind } = checkedDocument(mine.text);
  if (kind === 'collection') return collectionLines(checkedCollection(mine.text), checkedCollection(theirs.text));
  if (kind === 'pose') {
    const [one, other] = await Promise.all([readWork('pose', mine), readWork('pose', theirs)]);
    return poseLines(diffPoses(completePose(one.document), completePose(other.document)));
  }
  const [one, other] = await Promise.all([readWork('sheet', mine), readWork('sheet', theirs)]);
  const atHand = [...mine.bases ?? [], ...theirs.bases ?? []].map((text) => parsePose(text));
  return sheetLines(await diffSheets(one.document, other.document, atHand), { mine: completeSheet(one.document), theirs: completeSheet(other.document) });
};
