import type { Channel } from '../anatomy/rom.js';
import type { BoneId, LandmarkId } from '../core/types.js';
import { extensionsOf, type MuscleId, type PoseSpecInput } from '../format/index.js';
import { aimBone, figureOf, resetBone, setBoneMode, setJoint, type BoneMode, type WorldChannel } from './bone.js';
import { counterpart } from './joints.js';

export type RootField = 'yaw' | 'pitch' | 'roll';

export type MetaPatch = Partial<
  Pick<
    PoseSpecInput,
    'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'difficulty' | 'description' | 'tags' | 'cues' | 'drishti' | 'breath'
  >
>;

export type EditorAction =
  | { type: 'set-joint'; bone: BoneId; channel: Channel; value: number }
  | { type: 'set-world'; bone: BoneId; channel: WorldChannel; value: number }
  | { type: 'aim-bone'; bone: BoneId; azimuth: number; elevation: number }
  | { type: 'set-bone-mode'; bone: BoneId; mode: BoneMode }
  | { type: 'reset-bone'; bone: BoneId }
  | { type: 'set-root'; field: RootField; value: number }
  | { type: 'set-camera'; camera: PoseSpecInput['camera'] }
  | { type: 'toggle-mirror' }
  | { type: 'set-meta'; patch: MetaPatch }
  | { type: 'set-muscle'; list: 'engaged' | 'stretched'; muscle: MuscleId; on: boolean }
  | { type: 'set-contact'; landmark: LandmarkId; on: boolean }
  | { type: 'set-props'; props: PoseSpecInput['props'] };

/** Whether an edit of one limb is made on the opposite limb as well. */
export type Sides = 'one' | 'both';

type Handler<K extends EditorAction['type']> = (
  pose: PoseSpecInput,
  action: Extract<EditorAction, { type: K }>,
) => PoseSpecInput;

const toggled = <T>(list: readonly T[] | undefined, value: T, change: 'add' | 'delete'): T[] => {
  const set = new Set(list);
  set[change](value);
  return [...set];
};

const HANDLERS: { readonly [K in EditorAction['type']]: Handler<K> } = {
  'set-joint': (pose, a) => setJoint(pose, a.bone, a.channel, a.value),
  'set-world': (pose, a) => aimBone(pose, a.bone, { [a.channel]: a.value }),
  'aim-bone': (pose, a) => aimBone(pose, a.bone, { azimuth: a.azimuth, elevation: a.elevation }),
  'set-bone-mode': (pose, a) => setBoneMode(pose, a.bone, a.mode),
  'reset-bone': (pose, a) => resetBone(pose, a.bone),
  'set-root': (pose, a) => {
    const figure = figureOf(pose);
    return { ...pose, figure: { ...figure, root: { ...figure.root, [a.field]: a.value } } };
  },
  'set-camera': (pose, a) => ({
    ...pose,
    camera: typeof a.camera === 'object' ? { ...extensionsOf(pose.camera), ...a.camera } : a.camera,
  }),
  'toggle-mirror': (pose) => {
    const figure = figureOf(pose);
    return { ...pose, figure: { ...figure, mirror: figure.mirror !== true } };
  },
  'set-meta': (pose, a) => ({ ...pose, ...a.patch }),
  'set-muscle': (pose, a) => {
    const list = toggled(pose.muscles?.[a.list], a.muscle, a.on ? 'add' : 'delete');
    return { ...pose, muscles: { ...pose.muscles, [a.list]: list } };
  },
  'set-contact': (pose, a) => ({ ...pose, contact: toggled(pose.contact, a.landmark, a.on ? 'add' : 'delete') }),
  'set-props': (pose, a) => ({ ...pose, props: a.props ?? [] }),
};

/** Subtracting from zero keeps a zero positive; a negative zero would reach the file as "-0". */
const reflected = (value: number): number => 0 - value;

/**
 * The same edit on the opposite limb, or null for an edit that has no other side. Joint
 * angles carry over, because each is measured from its own limb's anatomy. Directions are
 * absolute, so left and right change places: azimuth and twist turn the other way.
 */
export const mirrorAction = (action: EditorAction): EditorAction | null => {
  if (!('bone' in action)) return null;
  const bone = counterpart(action.bone);
  if (bone === null) return null;
  if (action.type === 'aim-bone') return { ...action, bone, azimuth: reflected(action.azimuth) };
  if (action.type === 'set-world' && action.channel !== 'elevation') {
    return { ...action, bone, value: reflected(action.value) };
  }
  return { ...action, bone };
};

const apply = (pose: PoseSpecInput, action: EditorAction): PoseSpecInput =>
  (HANDLERS[action.type] as Handler<EditorAction['type']>)(pose, action);

/** The single pure reducer behind every edit: a pose document in, a new one out. */
export const reduce = (pose: PoseSpecInput, action: EditorAction, sides: Sides = 'one'): PoseSpecInput => {
  const edited = apply(pose, action);
  const twin = sides === 'both' ? mirrorAction(action) : null;
  return twin === null ? edited : apply(edited, twin);
};
