/** The blocks about the body and the view of it: bones, joint ranges, landmarks, cameras and muscles. */
import {
  BODY_SIDES, BONE_IDS, boneEndingAt, CAMERA_PRESET_IDS, CAMERA_PRESETS, channelsOf, completePose, blankPose, FAR_OUTSIDE_DEG, MOST_TURNED_OUT,
  LANDMARK_IDS, MUSCLE_IDS, muscleEntry, MUSCLES, ROM, solvePose, type BoneId, type Channel, type Range, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { code, codes, rounded, table } from './docs-markdown.js';

/** The figure of a new pose stands in anatomical neutral, so it shows the rig as it is at rest. */
const atRest = (): Skeleton => solvePose(completePose(blankPose()));

const DIRECTIONS = [['left', 'right'], ['up', 'down'], ['forward', 'back']] as const;

const SHOWN_FROM = 0.001;

/** Where a bone points, in the words of the figure: "down", or "down 0.342, forward 0.94". */
const direction = (dir: Vec3): string => {
  const parts = DIRECTIONS.flatMap(([positive, negative], axis) => {
    const part = dir[axis] ?? 0;
    if (Math.abs(part) < SHOWN_FROM) return [];
    return [{ word: part > 0 ? positive : negative, size: rounded(Math.abs(part)) }];
  });
  const [only] = parts;
  return parts.length === 1 && only !== undefined ? only.word : parts.map(({ word, size }) => `${word} ${size}`).join(', ');
};

export const bones = (): string => {
  const { rig } = atRest();
  const rows = BONE_IDS.map((id) => {
    const bone = rig.bones.find((candidate) => candidate.id === id);
    if (bone === undefined) throw new Error(`the rig has no bone "${id}"`);
    const hangs = bone.parent === null ? 'the root' : `the ${bone.attach} of ${code(bone.parent)}`;
    return [code(id), hangs, rounded(bone.length), direction(bone.dir)];
  });
  return table(['Bone', 'Hangs on', 'Length in body heights', 'Points at rest'], rows);
};

export const landmarks = (): string => {
  const skeleton = atRest();
  const rows = LANDMARK_IDS.map((id) => {
    const bone = boneEndingAt(id);
    const [x, y, z] = skeleton.landmarks[id];
    return [code(id), bone === null ? '' : `the end of ${code(bone)}`, rounded(x), rounded(y), rounded(z)];
  });
  return table(['Landmark', 'Is', 'x (left)', 'y (up)', 'z (forward)'], rows);
};

/** Bones that share their ranges, such as the two knees, are one group. */
const jointGroups = (): BoneId[][] => {
  const groups = new Map<(typeof ROM)[BoneId], BoneId[]>();
  for (const bone of BONE_IDS) groups.set(ROM[bone], [...(groups.get(ROM[bone]) ?? []), bone]);
  return [...groups.values()];
};

/** What a joint can do while it is nearly straight, where that is less. */
const straightNote = ({ straight }: Range): string => (straight === undefined ? ''
  : `Bent by ${straight.upTo} or less only ${straight.min} to ${straight.max}. The rest comes evenly up to a bend of ${straight.fullFrom}.`);

const rangeRow = (joints: string, channel: Channel, range: Range): string[] => [
  joints, code(channel), String(range.min), String(range.max), range.positive, range.negative, range.zero ?? straightNote(range),
];

export const ranges = (): string => {
  const rows = jointGroups().flatMap((group) => {
    const [first] = group as [BoneId];
    return channelsOf(first).map((channel) => rangeRow(codes(group), channel, ROM[first][channel] as Range));
  });
  const head = ['Joint', 'Key', 'From', 'To', 'Positive is', 'Negative is', 'Where zero is, and what it hangs on'];
  const rule = `An angle under \`joints\` that is outside its range is a warning, and more than ${FAR_OUTSIDE_DEG} degrees outside an error. ` +
    `Turning out a thigh whose knee is folded, as in Lotus, stays a warning up to ${MOST_TURNED_OUT} degrees.`;
  return `${table(head, rows)}\n\n${rule}`;
};

export const cameras = (): string => {
  const rows = CAMERA_PRESET_IDS.map((id) => {
    const { azimuth, elevation, roll } = CAMERA_PRESETS[id];
    return [code(id), String(azimuth), String(elevation), String(roll)];
  });
  return table(['Camera', 'azimuth', 'elevation', 'roll'], rows);
};

export const muscles = (): string => {
  const rows = MUSCLE_IDS.map((id) => {
    const { label, latin, region } = MUSCLES[id];
    const sides = [...new Set(BODY_SIDES.map((side) => muscleEntry(id, side)))].filter((entry) => entry !== id);
    return [code(id), sides.length === 0 ? 'lies in the middle' : codes(sides), label, latin, region];
  });
  return table(['Both sides', 'Left or right alone', 'Name', 'Latin', 'Region'], rows);
};
