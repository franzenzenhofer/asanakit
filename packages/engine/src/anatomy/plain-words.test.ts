import { describe, expect, test } from 'vitest';
import { channelsOf, ROM, type Channel, type Range } from './rom.js';
import { rotateVec3 } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { BONE_IDS, type BoneId, type JointRotation } from '../core/types.js';
import { dot3, sub3, type Vec3 } from '../core/vec3.js';

/**
 * The plain words of `rom.ts` stand on the buttons a yoga teacher taps, one tap being 5 degrees. This test says
 * below what each word promises, takes one step, and looks whether the solver keeps the promise.
 *
 * A word has to hold in more than the standing figure: an arm that goes "Forward, then up" goes up only from the
 * horizontal. So a promise names the angles it starts from. Directions belong to the figure, which stands with its
 * arms down and its palms forward: "outward" is away from its midline on either side.
 */
type Direction = 'forward' | 'backward' | 'up' | 'down' | 'outward' | 'inward' | 'left' | 'right';

/** The part of the bone to watch: its far end, or a side of it at rest. The thumb is on the outer side of the hand. */
type Part = 'end' | 'front' | 'top' | 'thumb' | 'sole';

interface Claim {
  readonly part: Part;
  readonly goes: Direction;
  readonly from?: Partial<JointRotation>;
  /** How much of the movement goes that way, 1 being all of it. Less than `MOST` only on an arc between two ways. */
  readonly share?: number;
}

type Words = Readonly<Record<string, readonly Claim[]>>;

const TURNS_LEFT_AND_RIGHT: Words = {
  'Turn left': [{ part: 'front', goes: 'left' }],
  'Turn right': [{ part: 'front', goes: 'right' }],
};
const TILTS_LEFT_AND_RIGHT: Words = {
  'Tilt left': [{ part: 'end', goes: 'left' }],
  'Tilt right': [{ part: 'end', goes: 'right' }],
};
const SPINE: Words = {
  'Bend forward': [{ part: 'end', goes: 'forward' }],
  'Bend back': [{ part: 'end', goes: 'backward' }],
  'Bend left': [{ part: 'end', goes: 'left' }],
  'Bend right': [{ part: 'end', goes: 'right' }],
  ...TURNS_LEFT_AND_RIGHT,
};
const TURNS_THUMB: Words = {
  // With the thumb forward, halfway between the two ends of the forearm.
  'Turn thumb out': [{ part: 'thumb', goes: 'outward', from: { twist: -90 } }],
  'Turn thumb in': [{ part: 'thumb', goes: 'inward', from: { twist: -90 } }],
};
const TILTS_FORWARD_AND_BACK: Words = {
  'Tilt forward': [{ part: 'top', goes: 'forward' }],
  'Tilt back': [{ part: 'top', goes: 'backward' }],
};

const PROMISES: Readonly<Record<string, Words>> = {
  pelvis: { ...TILTS_FORWARD_AND_BACK, ...TILTS_LEFT_AND_RIGHT, ...TURNS_LEFT_AND_RIGHT },
  spine: SPINE,
  thorax: SPINE,
  neck: SPINE,
  head: {
    // The face turns down as the crown goes forward.
    'Tuck chin': [{ part: 'front', goes: 'down' }, { part: 'end', goes: 'forward' }],
    'Lift chin': [{ part: 'front', goes: 'up' }, { part: 'end', goes: 'backward' }],
    ...TILTS_LEFT_AND_RIGHT,
    ...TURNS_LEFT_AND_RIGHT,
  },
  clavicle: {
    'Shift forward': [{ part: 'end', goes: 'forward' }],
    'Shift back': [{ part: 'end', goes: 'backward' }],
    'Toward ear': [{ part: 'end', goes: 'up' }],
    'Away from ear': [{ part: 'end', goes: 'down' }],
    ...TILTS_FORWARD_AND_BACK,
  },
  upperArm: {
    // An arc from behind the body to overhead, and back the same way.
    'Forward, then up': [
      { part: 'end', goes: 'forward', from: { flex: -60 }, share: 0.5 },
      { part: 'end', goes: 'forward' },
      { part: 'end', goes: 'up', from: { flex: 90 } },
      { part: 'end', goes: 'up', from: { flex: 135 }, share: 0.65 },
    ],
    'Down, then back': [
      { part: 'end', goes: 'down', from: { flex: 135 }, share: 0.65 },
      { part: 'end', goes: 'down', from: { flex: 90 } },
      { part: 'end', goes: 'backward' },
      { part: 'end', goes: 'backward', from: { flex: -60 }, share: 0.45 },
    ],
    // Hanging, held forward and held overhead: always away from the midline. Held sideways: away from the ribs.
    'Away from body': [
      { part: 'end', goes: 'outward' },
      { part: 'end', goes: 'outward', from: { flex: 90 } },
      { part: 'end', goes: 'outward', from: { flex: 180 } },
      { part: 'end', goes: 'up', from: { abduct: 90 } },
    ],
    'Toward body': [
      { part: 'end', goes: 'inward' },
      { part: 'end', goes: 'inward', from: { flex: 90 } },
      { part: 'end', goes: 'inward', from: { flex: 180 } },
      { part: 'end', goes: 'down', from: { abduct: 90 } },
    ],
    'Turn out': [{ part: 'front', goes: 'outward' }, { part: 'front', goes: 'outward', from: { flex: 90 } }],
    'Turn in': [{ part: 'front', goes: 'inward' }, { part: 'front', goes: 'inward', from: { flex: 90 } }],
  },
  forearm: {
    Bend: [{ part: 'end', goes: 'forward' }, { part: 'end', goes: 'up', from: { flex: 90 } }],
    Straighten: [{ part: 'end', goes: 'down', from: { flex: 90 } }],
    ...TURNS_THUMB,
  },
  hand: {
    // The palm faces forward at rest.
    'Bend to palm': [{ part: 'end', goes: 'forward' }],
    'Bend back': [{ part: 'end', goes: 'backward' }],
    'To the thumb': [{ part: 'end', goes: 'outward' }],
    'To little finger': [{ part: 'end', goes: 'inward' }],
  },
  hip: {
    'Shift forward': [{ part: 'end', goes: 'forward' }],
    'Shift back': [{ part: 'end', goes: 'backward' }],
    'Toward ribs': [{ part: 'end', goes: 'up' }],
    'Away from ribs': [{ part: 'end', goes: 'down' }],
    ...TILTS_FORWARD_AND_BACK,
  },
  thigh: {
    'Toward chest': [{ part: 'end', goes: 'forward' }, { part: 'end', goes: 'up', from: { flex: 90 } }],
    'Away from chest': [{ part: 'end', goes: 'down', from: { flex: 90 } }, { part: 'end', goes: 'backward' }],
    'Out to the side': [{ part: 'end', goes: 'outward' }, { part: 'end', goes: 'outward', from: { flex: 90 } }],
    'To the middle': [{ part: 'end', goes: 'inward' }, { part: 'end', goes: 'inward', from: { flex: 90 } }],
    // The front of the thigh, and the kneecap with it.
    'Turn out': [{ part: 'front', goes: 'outward' }, { part: 'front', goes: 'outward', from: { flex: 90 } }],
    'Turn in': [{ part: 'front', goes: 'inward' }, { part: 'front', goes: 'inward', from: { flex: 90 } }],
  },
  shin: {
    Bend: [{ part: 'end', goes: 'backward' }, { part: 'end', goes: 'up', from: { flex: 90 } }],
    Straighten: [{ part: 'end', goes: 'down', from: { flex: 90 } }],
    'Turn shin out': [{ part: 'front', goes: 'outward' }, { part: 'front', goes: 'outward', from: { flex: 90 } }],
    'Turn shin in': [{ part: 'front', goes: 'inward' }, { part: 'front', goes: 'inward', from: { flex: 90 } }],
  },
  foot: {
    'Toes to shin': [{ part: 'end', goes: 'up' }],
    'Point toes': [{ part: 'end', goes: 'down' }],
    'Toes out': [{ part: 'end', goes: 'outward' }],
    'Toes in': [{ part: 'end', goes: 'inward' }],
    'Turn sole out': [{ part: 'sole', goes: 'outward' }],
    'Turn sole in': [{ part: 'sole', goes: 'inward' }],
  },
};

/** Movements of a joint for which no button is offered. The wrist only gives way when it turns; the forearm turns. */
const WITHOUT_WORDS = ['handL.twist', 'handR.twist'];

const TAP_DEG = 5;
const LONGEST_LABEL = 16;
/** Most of the way, not only a trace of it: the word names the main direction of the movement. */
const MOST = 0.9;

const baseOf = (bone: BoneId): string => bone.replace(/[LR]$/, '');
const outwardOf = (bone: BoneId): Vec3 => [bone.endsWith('R') ? -1 : 1, 0, 0];
const opposite = ([x, y, z]: Vec3): Vec3 => [-x, -y, -z];

const vectorOf = (direction: Direction, bone: BoneId): Vec3 =>
  ({
    forward: [0, 0, 1] as Vec3,
    backward: [0, 0, -1] as Vec3,
    up: [0, 1, 0] as Vec3,
    down: [0, -1, 0] as Vec3,
    left: [1, 0, 0] as Vec3,
    right: [-1, 0, 0] as Vec3,
    outward: outwardOf(bone),
    inward: opposite(outwardOf(bone)),
  })[direction];

const restOf = (part: Part, bone: BoneId): Vec3 => {
  const end = DEFAULT_RIG.bones.find((def) => def.id === bone)?.dir;
  if (end === undefined) throw new Error(`The rig has no bone "${bone}"`);
  return { end, front: [0, 0, 1] as Vec3, top: [0, 1, 0] as Vec3, sole: [0, -1, 0] as Vec3, thumb: outwardOf(bone) }[part];
};

/** Where a part of the bone points, on a standing figure that moves this one joint. */
const pointing = (bone: BoneId, part: Part, rotation: Partial<JointRotation>): Vec3 => {
  const root = { position: [0, 0, 0] as Vec3, yaw: 0, pitch: 0, roll: 0, scale: 1 };
  const skeleton = solveSkeleton({ root, joints: { [bone]: rotation }, world: {}, grounded: false }, DEFAULT_RIG);
  return rotateVec3(skeleton.bones[bone].orientation, restOf(part, bone));
};

interface Button {
  readonly bone: BoneId;
  readonly channel: Channel;
  readonly step: number;
  readonly word: string;
}

const buttons: readonly Button[] = BONE_IDS.flatMap((bone) =>
  channelsOf(bone).flatMap((channel) => {
    const { plain } = ROM[bone][channel] as Range;
    if (plain === undefined) return [];
    return [
      { bone, channel, step: TAP_DEG, word: plain.positive },
      { bone, channel, step: -TAP_DEG, word: plain.negative },
    ];
  }),
);

/** The path of the far end during one tap. */
const tapped = (bone: BoneId, from: Partial<JointRotation>, channel: Channel, step: number): Vec3 =>
  sub3(pointing(bone, 'end', { ...from, [channel]: (from[channel] ?? 0) + step }), pointing(bone, 'end', from));

describe('every plain word says what one tap does', () => {
  test.each(buttons)('$bone $channel $step is "$word"', ({ bone, channel, step, word }) => {
    const promises = PROMISES[baseOf(bone)]?.[word];
    if (promises === undefined) throw new Error(`Nothing says what "${word}" of "${bone}" promises: add it`);
    for (const { part, goes, from = {}, share = MOST } of promises) {
      const before = pointing(bone, part, from);
      const after = pointing(bone, part, { ...from, [channel]: (from[channel] ?? 0) + step });
      const moved = sub3(after, before);
      const along = dot3(moved, vectorOf(goes, bone)) / Math.hypot(...moved);
      expect(along, `"${word}" from ${JSON.stringify(from)} should take the ${part} ${goes}`).toBeGreaterThan(share);
    }
  });

  test.each(['forearmL', 'forearmR'] as const)('the thumb of %s goes one way through the whole turn', (bone) => {
    const { min, max } = ROM[bone].twist as Range;
    const outward: number[] = [];
    for (let twist = min; twist <= max; twist += TAP_DEG) {
      outward.push(dot3(pointing(bone, 'thumb', { twist }), outwardOf(bone)));
    }
    expect(outward).toEqual([...outward].sort((a, b) => a - b));
  });

  test.each([
    { word: 'Forward, then up', starts: [-60, 0, 90, 135], step: TAP_DEG, ways: ['forward', 'up'] },
    { word: 'Down, then back', starts: [135, 90, 0, -60], step: -TAP_DEG, ways: ['down', 'backward'] },
  ] as const)('the arm goes "$word" in this order', ({ word, starts, step, ways }) => {
    expect(ROM.upperArmL.flex?.plain?.[step > 0 ? 'positive' : 'negative']).toBe(word);
    const [first, second] = ways.map((way) => vectorOf(way, 'upperArmL')) as [Vec3, Vec3];
    const taken = starts.map((flex) => {
      const moved = tapped('upperArmL', { flex }, 'flex', step);
      return dot3(moved, first) > dot3(moved, second) ? ways[0] : ways[1];
    });
    expect(taken).toEqual([ways[0], ways[0], ways[1], ways[1]]);
  });

  test('a limb out to the side hardly follows its flex buttons, so the Studio must not offer them there (E9-19)', () => {
    const degreesMoved = (bone: BoneId, abduct: number): number =>
      (2 * Math.asin(Math.hypot(...tapped(bone, { abduct }, 'flex', TAP_DEG)) / 2) * 180) / Math.PI;
    expect(degreesMoved('upperArmL', 90)).toBeCloseTo(0, 2);
    expect(degreesMoved('upperArmL', 120)).toBeCloseTo(2.5, 2);
    expect(tapped('upperArmL', { abduct: 120 }, 'flex', TAP_DEG)[2], 'goes back, not forward').toBeLessThan(0);
    expect(degreesMoved('thighL', 85)).toBeCloseTo(0.44, 2);
  });

  test('every promise belongs to a word the table uses', () => {
    const used = new Set(buttons.map(({ bone, word }) => `${baseOf(bone)}: ${word}`));
    const promised = Object.entries(PROMISES).flatMap(([base, words]) => Object.keys(words).map((word) => `${base}: ${word}`));
    expect(promised.filter((row) => !used.has(row))).toEqual([]);
  });
});

describe('every plain word fits on a button and needs no training', () => {
  const words = [...new Set(buttons.map((button) => button.word))];

  test('every movement of every bone has two of them, but for those named above', () => {
    const wordless = BONE_IDS.flatMap((bone) =>
      channelsOf(bone).filter((channel) => ROM[bone][channel]?.plain === undefined).map((channel) => `${bone}.${channel}`),
    );
    expect(wordless).toEqual(WITHOUT_WORDS);
  });

  test.each(words)('"%s" is short', (word) => {
    expect(word.length).toBeGreaterThan(0);
    expect(word.length).toBeLessThanOrEqual(LONGEST_LABEL);
  });

  test('no two buttons of one joint read the same', () => {
    for (const bone of BONE_IDS) {
      const own = buttons.filter((button) => button.bone === bone).map((button) => button.word);
      expect(new Set(own).size, bone).toBe(own.length);
    }
  });

  test('left and right are said of the middle of the body only, so a mirrored limb keeps its words', () => {
    const limbs = buttons.filter(({ bone }) => baseOf(bone) !== bone);
    expect(limbs.filter(({ word }) => /left|right/i.test(word))).toEqual([]);
  });
});
