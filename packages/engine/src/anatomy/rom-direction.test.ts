import { describe, expect, test } from 'vitest';
import { channelsOf, ROM, termFor, type Channel } from './rom.js';
import { rotateVec3 } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { BONE_IDS, type BoneId, type JointRotationInput, type KinematicPose } from '../core/types.js';
import { dot3, sub3, type Vec3 } from '../core/vec3.js';

/**
 * The words in `rom.ts` are read by people, the signs in `rig.ts` are read by the solver. This test
 * holds them together: it takes the word for a movement, looks up below which way anatomy says that
 * movement goes, and checks that the solver goes there.
 *
 * All directions are seen from the figure in the anatomical position: standing, arms down, palms
 * forward. "Outward" is away from the midline, so it is +x on the left side and -x on the right.
 */
type Direction = 'forward' | 'backward' | 'up' | 'down' | 'outward' | 'inward' | 'left' | 'right';

/** Per bone without its side: every word for a movement, and where the end of the bone goes. */
type Words = Readonly<Record<string, Direction>>;

const BENDS_FORWARD = { Flexion: 'forward', Extension: 'backward' } as const;
const SWINGS_SIDEWAYS = { Abduction: 'outward', Adduction: 'inward' } as const;
const LEANS_AND_TURNS = {
  'Left lateral flexion': 'left',
  'Right lateral flexion': 'right',
  'Left axial rotation': 'left',
  'Right axial rotation': 'right',
} as const;
const GIRDLE = {
  Protraction: 'forward',
  Retraction: 'backward',
  Elevation: 'up',
  Depression: 'down',
  // The upper edge rolls forward, so a limb that points forward from the girdle goes down.
  'Anterior rotation': 'down',
  'Posterior rotation': 'up',
} as const;
// Supination turns the palm, and with it the fingers of a flexed hand, outward.
const TURNS_THE_PALM = { Supination: 'outward', Pronation: 'inward' } as const;

const ANATOMY: Readonly<Record<string, Words>> = {
  // Anterior tilt carries the upper rim of the pelvis forward.
  pelvis: { 'Anterior tilt': 'forward', 'Posterior tilt': 'backward', ...LEANS_AND_TURNS },
  spine: { ...BENDS_FORWARD, ...LEANS_AND_TURNS },
  thorax: { ...BENDS_FORWARD, ...LEANS_AND_TURNS },
  neck: { ...BENDS_FORWARD, ...LEANS_AND_TURNS },
  head: { ...BENDS_FORWARD, ...LEANS_AND_TURNS },
  clavicle: GIRDLE,
  // The bent forearm points forward, so external rotation carries the hand outward.
  upperArm: { ...BENDS_FORWARD, ...SWINGS_SIDEWAYS, 'External rotation': 'outward', 'Internal rotation': 'inward' },
  forearm: { ...BENDS_FORWARD, ...TURNS_THE_PALM },
  // With the palm forward the thumb, and so the radius, is on the outer side.
  hand: { ...BENDS_FORWARD, 'Radial deviation': 'outward', 'Ulnar deviation': 'inward', ...TURNS_THE_PALM },
  hip: GIRDLE,
  // The bent shin points backward, so external rotation carries the foot inward, as in a figure four.
  thigh: { ...BENDS_FORWARD, ...SWINGS_SIDEWAYS, 'External rotation': 'inward', 'Internal rotation': 'outward' },
  // External rotation of the shin turns the toes out.
  shin: { Flexion: 'backward', Extension: 'forward', 'External rotation': 'outward', 'Internal rotation': 'inward' },
  // Eversion tips the sole to face outward.
  foot: { Dorsiflexion: 'up', Plantarflexion: 'down', ...SWINGS_SIDEWAYS, Eversion: 'outward', Inversion: 'inward' },
};

/** The next bone along the limb. A roll does not move the end of its own bone, but it swings this one. */
const CHILD: Readonly<Partial<Record<BoneId, BoneId>>> = {
  pelvis: 'spine',
  spine: 'thorax',
  thorax: 'neck',
  neck: 'head',
  clavicleL: 'upperArmL',
  clavicleR: 'upperArmR',
  upperArmL: 'forearmL',
  upperArmR: 'forearmR',
  forearmL: 'handL',
  forearmR: 'handR',
  hipL: 'thighL',
  hipR: 'thighR',
  thighL: 'shinL',
  thighR: 'shinR',
  shinL: 'footL',
  shinR: 'footR',
};

const STEP_DEG = 10;
const FORWARD: Vec3 = [0, 0, 1];
const DOWN: Vec3 = [0, -1, 0];

/** Nothing hangs off these bones, so their roll is read from the way a side of them looks: face, palm, sole. */
const LOOKS: Readonly<Partial<Record<BoneId, Vec3>>> = {
  head: FORWARD,
  handL: FORWARD,
  handR: FORWARD,
  footL: DOWN,
  footR: DOWN,
};

const baseOf = (bone: BoneId): string => bone.replace(/[LR]$/, '');

const vectorOf = (direction: Direction, bone: BoneId): Vec3 => {
  const outward = bone.endsWith('R') ? -1 : 1;
  const vectors: Record<Direction, Vec3> = {
    forward: FORWARD,
    backward: [0, 0, -1],
    up: [0, 1, 0],
    down: [0, -1, 0],
    left: [1, 0, 0],
    right: [-1, 0, 0],
    outward: [outward, 0, 0],
    inward: [-outward, 0, 0],
  };
  return vectors[direction];
};

const solve = (joints: KinematicPose['joints']) =>
  solveSkeleton(
    { root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 }, joints, world: {}, grounded: false },
    DEFAULT_RIG,
  );

/** The point to watch: the end of the bone, for a roll the end of its child bent by 90 degrees. */
const watchedPoint = (bone: BoneId, channel: Channel, rotation: JointRotationInput): Vec3 => {
  if (channel !== 'twist') return solve({ [bone]: rotation }).bones[bone].end;
  const side = LOOKS[bone];
  if (side !== undefined) return rotateVec3(solve({ [bone]: rotation }).bones[bone].orientation, side);
  const child = CHILD[bone];
  if (child === undefined) throw new Error(`No child bone shows the roll of "${bone}": add it to CHILD`);
  return solve({ [bone]: rotation, [child]: { flex: 90 } }).bones[child].end;
};

const travel = (bone: BoneId, channel: Channel, degrees: number): Vec3 =>
  sub3(watchedPoint(bone, channel, { [channel]: degrees }), watchedPoint(bone, channel, {}));

const movements = BONE_IDS.flatMap((bone) =>
  channelsOf(bone).flatMap((channel) =>
    [STEP_DEG, -STEP_DEG].map((degrees) => ({
      bone,
      channel,
      degrees,
      word: termFor(bone, channel, degrees) as string,
    })),
  ),
);

describe('every joint word says what the solver does', () => {
  test.each(movements)('$bone $channel $degrees is $word', ({ bone, channel, degrees, word }) => {
    const direction = ANATOMY[baseOf(bone)]?.[word];
    if (direction === undefined) throw new Error(`Anatomy has no row for "${word}" of "${bone}": add one`);

    const moved = travel(bone, channel, degrees);
    const along = dot3(moved, vectorOf(direction, bone));
    // Most of the way, not only a trace of it: the word names the main direction of the movement.
    expect(along / Math.hypot(...moved), `"${word}" should go ${direction}, moved ${moved.join(', ')}`).toBeGreaterThan(0.9);
  });

  test('the channels under test are all the channels the table has', () => {
    const inTable = BONE_IDS.flatMap((bone) => Object.keys(ROM[bone]).map((channel) => `${bone}.${channel}`));
    const tested = movements.filter((m) => m.degrees > 0).map((m) => `${m.bone}.${m.channel}`);
    expect(tested.sort()).toEqual(inTable.sort());
  });

  test('every row of anatomy is a word the table uses', () => {
    const used = new Set(movements.map((m) => `${baseOf(m.bone)}: ${m.word}`));
    const rows = Object.entries(ANATOMY).flatMap(([base, words]) => Object.keys(words).map((w) => `${base}: ${w}`));
    expect(rows.filter((row) => !used.has(row))).toEqual([]);
  });
});
