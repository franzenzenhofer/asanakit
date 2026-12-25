import type { z } from 'zod';
import { mirrorId, sideOf, type BoneId, type LandmarkId } from '../core/types.js';
import { isExtension } from './extensions.js';
import { reflected } from './numbers.js';
import type { Expectation } from './expect.js';
import { defOf } from './schema-walk.js';
import { annotationSchema, propSchema, type PoseSpecInput } from './schema.js';
import { requireWhole } from './variation.js';
import type { BodySide } from './vocabulary.js';

/*
 * The table of section 5 of the spec, as data: what every field of a pose becomes on the other side. The types ask for a
 * rule for each field and for each type of prop and annotation, so a new one does not compile until somebody has said
 * here whether it has a side.
 */

type Figure = NonNullable<PoseSpecInput['figure']>;
type Root = NonNullable<Figure['root']>;
type Joint = NonNullable<NonNullable<Figure['joints']>[BoneId]>;
type JointAngles = Exclude<Joint, number>;
type Direction = NonNullable<NonNullable<Figure['aim']>[BoneId]>;
type Annotation = NonNullable<PoseSpecInput['annotations']>[number];
type Prop = NonNullable<PoseSpecInput['props']>[number];

type Rule<Value> = (value: Value) => Value;
type Rules<Fields> = { readonly [Key in keyof Fields]-?: Rule<Exclude<Fields[Key], undefined>> };

/** A list whose entries say with `type` which fields they have. */
type Typed = { readonly type: string };
type RulesByType<Entry extends Typed> = {
  readonly [Type in Entry['type']]: Rules<Omit<Extract<Entry, { type: Type }>, 'type'>>;
};

const same = <Value>(value: Value): Value => value;

const each = <Item>(rule: Rule<Item>): Rule<Item[]> => (list) => list.map(rule);

/** By the rules, field by field. What is not there stays away, and the keys of other programs stay as they are. */
const byRules = <Fields extends object>(rules: Rules<Fields>): Rule<Fields> => (fields) => {
  const mirrored = (Object.keys(rules) as (keyof Fields)[]).flatMap((key) => {
    const value = fields[key] as Exclude<Fields[typeof key], undefined> | undefined;
    return value === undefined ? [] : [[key, rules[key](value)]];
  });
  return { ...fields, ...Object.fromEntries(mirrored) as Partial<Fields> };
};

const OTHER_SIDE: Readonly<Record<BodySide, BodySide>> = { left: 'right', right: 'left' };

const otherSide = (side: BodySide): BodySide => OTHER_SIDE[side];

const sidewaysFirst = ([x, other]: [number, number]): [number, number] => [reflected(x), other];

/** A prop turned by half a circle stands the same whichever way it was turned, so the number stays. */
const otherTurn = (degrees: number): number => (degrees % 180 === 0 ? degrees : reflected(degrees));

/** Every bone under the name of its counterpart. The keys of other programs keep their name and their value. */
const mirrorBones = <V>(mirrorValue: (value: V, bone: BoneId) => V): Rule<Partial<Record<BoneId, V>>> => (map) =>
  Object.fromEntries((Object.entries(map) as [BoneId, V | undefined][]).map(([bone, value]) =>
    isExtension(bone) || value === undefined ? [bone, value] : [mirrorId(bone), mirrorValue(value, bone)]));

const mirrorTrunkJoint = byRules<JointAngles>({
  flex: same, extend: same, abduct: reflected, adduct: reflected,
  twist: reflected, externalRotation: reflected, internalRotation: reflected,
});

/**
 * A limb counts its angles from its own side of the body, so they are the same on the other side. The trunk has one set
 * of axes for both: it leans and turns to the left with a positive angle, and to the right with a negative one.
 */
const mirrorJoint = (joint: Joint, bone: BoneId): Joint =>
  typeof joint === 'number' || sideOf(bone) !== 'center' ? joint : mirrorTrunkJoint(joint);

const mirrorTrunkDirection = byRules<Direction>({ azimuth: reflected, elevation: same, twist: reflected });
const mirrorLimbDirection = byRules<Direction>({ azimuth: reflected, elevation: same, twist: same });

/** An azimuth counts from the middle of the body for every bone; a twist has the sign it has in a joint. */
const mirrorDirection = (direction: Direction, bone: BoneId): Direction =>
  sideOf(bone) === 'center' ? mirrorTrunkDirection(direction) : mirrorLimbDirection(direction);

const mirrorFigure = byRules<Figure>({
  grounded: same,
  root: byRules<Root>({ position: ([x, y, z]) => [reflected(x), y, z], yaw: reflected, pitch: same, roll: reflected, scale: same }),
  joints: mirrorBones<Joint>(mirrorJoint),
  aim: mirrorBones<Direction>(mirrorDirection),
});

const mirrorPair = <Id extends LandmarkId>([first, second]: [Id, Id]): [Id, Id] =>
  [mirrorId(first), mirrorId(second)];

/** What was true on one side is true of the same parts on the other. A twist turns the other way; up stays up. */
const mirrorClaim = byRules<Expectation>({
  touch: mirrorPair, apart: mirrorPair, onFloor: mirrorId, offFloor: mirrorId, level: mirrorPair, stacked: mirrorPair,
  straight: mirrorId, bent: mirrorId, twist: reflected, faces: same, within: same, atLeast: same,
});

const TEXT = { label: same, color: same };

const ANNOTATIONS: RulesByType<Annotation> = {
  angle: { at: mirrorId, from: mirrorId, to: mirrorId, radius: same, ...TEXT },
  line: { from: mirrorId, to: mirrorId, dashed: same, extend: same, ...TEXT },
  plumb: { at: mirrorId, dashed: same, ...TEXT },
  arrow: { from: mirrorId, to: mirrorId, curve: reflected, ...TEXT },
  label: { at: mirrorId, text: same, offset: sidewaysFirst, ...TEXT },
  point: { at: mirrorId, ...TEXT },
};

const STANDING = { at: sidewaysFirst, y: same, yaw: otherTurn };

const PROPS: RulesByType<Prop> = {
  ground: { y: same, width: same },
  mat: { ...STANDING, width: same, length: same, thickness: same },
  block: { at: mirrorId, rotation: otherTurn, width: same, height: same },
  strap: { from: mirrorId, to: mirrorId, sag: same },
  wall: { at: sidewaysFirst, yaw: otherTurn },
  bolster: { ...STANDING, length: same, diameter: same },
  chair: { ...STANDING, width: same, depth: same, seatHeight: same, backHeight: same },
  blanket: { ...STANDING, width: same, length: same, thickness: same },
};

type Options = typeof annotationSchema.options | typeof propSchema.options;

/**
 * The entry with each default it leaves unsaid that has a side, such as the offset of a label: the other side is not the
 * default, so it has to be written.
 */
const withSidedDefaults = <Entry extends Typed>(options: Options, rules: Rules<Entry>, entry: Entry): Entry => {
  const shape = options.find((option) => option.shape.type.value === entry.type)?.shape ?? {};
  const sided = Object.entries<z.core.$ZodType>(shape).flatMap(([key, field]) => {
    const def = defOf(field);
    if (entry[key as keyof Entry] !== undefined || def.type !== 'default') return [];
    const mirrored = (rules[key as keyof Entry] as Rule<unknown>)(def.defaultValue);
    return JSON.stringify(mirrored) === JSON.stringify(def.defaultValue) ? [] : [[key, def.defaultValue]];
  });
  return { ...entry, ...Object.fromEntries(sided) as Partial<Entry> };
};

const mirrorTyped = <Entry extends Typed>(options: Options, rulesByType: RulesByType<Entry>): Rule<Entry> => (entry) => {
  const rules = rulesByType[entry.type as Entry['type']] as unknown as Rules<Entry>;
  return byRules(rules)(withSidedDefaults(options, rules, entry));
};

const mirrorFields = byRules<PoseSpecInput>({
  asanakit: same, kind: same, id: same, name: same, sanskrit: same, translation: same, aliases: same, family: same,
  difficulty: same, description: same, tags: same, breath: same, drishti: same, cues: same,
  shows: otherSide,
  contact: each(mirrorId),
  expect: each(mirrorClaim),
  figure: mirrorFigure,
  props: each(mirrorTyped<Prop>(propSchema.options, PROPS)),
  annotations: each(mirrorTyped<Annotation>(annotationSchema.options, ANNOTATIONS)),
  muscles: same,
  camera: same,
  counterposes: same, cautions: same, modifications: same, references: same, review: same,
  source: same, derivedFrom: same, updated: same, by: same,
});

/**
 * The other side of an asana, written out: a pose like any other. Its solved figure, its props and its annotations are
 * the mirror image. The camera stays where it is. A variation has no other side of its own: its base would stay as it is.
 */
export const mirrorPose = <Pose extends PoseSpecInput>(pose: Pose): Pose => {
  requireWhole(pose, 'mirroring');
  return mirrorFields(pose) as Pose;
};
