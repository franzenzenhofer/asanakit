import { completePose, type PoseSpec, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

/*
 * The same content written down in another way, as section 12 of the spec allows: keys in another order, accents as
 * letters of their own, defaults said or left out, a negative zero, and a joint under its other names.
 */

const isMap = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Backwards, and from another key on. */
const reordered = <Item>(items: readonly Item[], turn: number): Item[] => {
  const from = items.length === 0 ? 0 : turn % items.length;
  return [...items.slice(from), ...items.slice(0, from)].reverse();
};

/** Every map in another order, every text with its accents apart, every zero a negative one. */
export const respelled = <Value>(value: Value, turn: number): Value => {
  if (Array.isArray(value)) return value.map((item: unknown) => respelled(item, turn)) as Value;
  if (isMap(value)) return Object.fromEntries(reordered(Object.entries(value), turn).map(([key, item]) => [key, respelled(item, turn)])) as Value;
  if (typeof value === 'string') return value.normalize('NFD') as Value;
  return (value === 0 ? -0 : value) as Value;
};

const OTHER_NAMES: Readonly<Record<string, string>> = {
  flex: 'extend', extend: 'flex', abduct: 'adduct', adduct: 'abduct', twist: 'internalRotation', externalRotation: 'internalRotation', internalRotation: 'twist',
};

type Joint = PoseSpec['figure']['joints'][keyof PoseSpec['figure']['joints']];

const jointByOtherNames = (joint: unknown): Joint => {
  const entries = Object.entries(typeof joint === 'number' ? { flex: joint } : joint as object) as [string, unknown][];
  return Object.fromEntries(entries.map(([name, angle]) => {
    const other = OTHER_NAMES[name];
    return other === undefined ? [name, angle] : [other, -(angle as number)];
  }));
};

/** A pose with everything said in the other way. */
export const poseRespelled = (pose: PoseSpecInput, turn: number): PoseSpec => {
  const whole = completePose(pose);
  const joints = Object.fromEntries(Object.entries(whole.figure.joints).map(([bone, joint]) => [bone, bone.startsWith('x-') ? joint : jointByOtherNames(joint)]));
  return respelled({ ...whole, figure: { ...whole.figure, joints } }, turn);
};
