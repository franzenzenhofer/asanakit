/** A prop as large as this figure needs it. The sizes in the format are for a figure of one stature, and a larger one gets a larger prop. */
import { propSchema, type Prop } from '../format/index.js';
import { roundedForFile } from '../format/numbers.js';
import { defaultProp, type PropType } from './default-prop.js';

export type PropOf<T extends PropType> = Extract<Prop, { type: T }>;

/** Every length of a prop but its place, which is somewhere in the room and not a size. */
const LENGTHS: readonly string[] = ['width', 'height', 'length', 'depth', 'thickness', 'diameter', 'seatHeight', 'backHeight', 'sag'];

export const usualProp = <T extends PropType>(type: T, scale: number): PropOf<T> =>
  Object.fromEntries(Object.entries(defaultProp(type)).map(([key, value]) =>
    [key, typeof value === 'number' && LENGTHS.includes(key) ? roundedForFile(value * scale) : value])) as PropOf<T>;

/** Whether a file can hold it. For a figure less than a hundredth of a stature high a blanket is thinner than the smallest size. */
export const isInFormat = (prop: Prop): boolean => propSchema.safeParse(prop).success;
