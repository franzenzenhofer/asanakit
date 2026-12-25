import { signal } from '@preact/signals';
import { parse as parseYamlRaw } from 'yaml';
import type { BoneId, LandmarkId } from '@asanakit/core/types.js';
import { propSchema, type PoseSpecInput } from '@asanakit/model/index.js';
import type { StyleId } from '@asanakit/render/styles.js';
import { reduce, type EditorAction } from './actions.js';
import type { SavedPose } from './collection.js';
import { emptyHistory, record, redo, undo, type History } from './history.js';

/**
 * A fresh figure standing in anatomical neutral - the blank canvas. Its mat is
 * a real mat, every dimension filled in from the schema's own defaults, because
 * nobody should have to invent the width of a yoga mat before they can draw.
 */
export const blankPose = (): PoseSpecInput => ({
  asanakit: 2,
  id: 'my-asana',
  name: 'My Asana',
  discipline: 'yoga',
  contact: ['toeL', 'toeR'],
  camera: 'front',
  figure: {},
  props: [propSchema.parse({ type: 'mat' })],
});

export const pose = signal<PoseSpecInput>(blankPose());
/** The entry in "My poses" this pose belongs to; null until it is saved for the first time. */
export const poseSavedAs = signal<string | null>(null);
export const selectedBone = signal<BoneId | null>(null);
/**
 * The JOINT you took hold of, when you grabbed a knob rather than a limb. The
 * sliders still belong to the bone it moves - a knee is not a thing you can set
 * an angle on, it is the end of a thigh - but the panel says what you are
 * holding, because otherwise grabbing a knee and being shown "Thigh L" reads as
 * the app ignoring you.
 */
export const selectedJoint = signal<LandmarkId | null>(null);
export const linkSides = signal(false);
export const view = signal<'2d' | '3d'>('2d');
export const styleId = signal<StyleId>('stick');

/**
 * Joint dots. Off by default: they are scaffolding for an author mid-edit, not
 * part of the drawing, and a finished figure should not be covered in them.
 * Whatever is on screen is what exports - the toggle feeds the same style
 * override both go through.
 */
export const showJoints = signal(false);

export const styleOverride = (): { figure: { joints: 'dots' | 'none' } } => ({
  figure: { joints: showJoints.value ? 'dots' : 'none' },
});
export const history = signal<History>(emptyHistory);

let lastWasTransient = false;

export interface DispatchOptions {
  /** Mid-gesture edits coalesce into one undo step; call commitGesture() when it ends. */
  readonly transient?: boolean;
}

export const dispatch = (action: EditorAction, options: DispatchOptions = {}): void => {
  const transient = options.transient === true;
  const next = reduce(pose.value, action, linkSides.value);
  if (next === pose.value) return;
  history.value = record(history.value, pose.value, transient, lastWasTransient);
  lastWasTransient = transient;
  pose.value = next;
};

export const commitGesture = (): void => {
  lastWasTransient = false;
};

export const undoEdit = (): void => {
  const result = undo(history.value, pose.value);
  if (result === null) return;
  history.value = result.history;
  pose.value = result.pose;
  lastWasTransient = false;
};

export const redoEdit = (): void => {
  const result = redo(history.value, pose.value);
  if (result === null) return;
  history.value = result.history;
  pose.value = result.pose;
  lastWasTransient = false;
};

/**
 * Replace the document wholesale and reset undo history. Without `savedAs` it is
 * a new document (blank, fork, import, shared link), whatever id it carries.
 */
export const loadPose = (next: PoseSpecInput, savedAs: string | null = null): void => {
  pose.value = next;
  poseSavedAs.value = savedAs;
  history.value = emptyHistory;
  selectedBone.value = null;
  lastWasTransient = false;
};

/** Open one of the teacher's own poses: saving updates that entry. */
export const openSavedPose = (saved: SavedPose): void =>
  loadPose(parseYamlRaw(saved.yaml) as PoseSpecInput, saved.id);

/** Start a pose of one's own from a library pose. */
export const forkPose = (yaml: string): void => {
  const original = parseYamlRaw(yaml) as PoseSpecInput;
  loadPose({ ...original, id: `${original.id}-variation`, name: `${original.name} (variation)` });
};
