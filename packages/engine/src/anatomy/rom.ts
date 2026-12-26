/**
 * What a body can actually do, and what to call it.
 *
 * The rig speaks three channels - flex, abduct, twist - because that is what
 * the quaternion solver needs. Which way each one turns a bone is data in
 * `core/rig.ts`. That is a fine language for a solver and a poor one for a
 * person, who asks for a knee that flexes and a shoulder that externally
 * rotates and would like to be told when neither is possible.
 *
 * So this table is the single place that says, per bone and per channel:
 *
 *  - the RANGE a real joint has, and
 *  - the WORD for each direction of travel, seen from the anatomical position:
 *    standing, arms down, palms forward, and
 *  - the PLAIN word for the same direction, for a teacher who never studied anatomy.
 *
 * `rom-direction.test.ts` moves every bone and proves each word, `plain-words.test.ts` does
 * it for the plain ones.
 *
 * The validator reads it, so lint speaks it. The editor reads it, so its
 * sliders cannot be dragged into an impossible body and its labels say
 * "Flexion / Extension" rather than "Flex". Change a number here and both
 * agree, forever - there is no second copy to forget.
 *
 * Ranges are generous by design: each ends where a trained body ends, not where a clinical
 * average does. `rom-check.ts` warns outside a range and calls it an error from
 * `FAR_OUTSIDE_DEG` beyond it. The number field always accepts more, but no one arrives
 * there by accident with a slider.
 *
 * A movement a joint does not have is simply absent. A knee does not abduct, and offering a
 * control for it is a lie about the body.
 *
 * Where the numbers come from:
 *  - AAOS: American Academy of Orthopaedic Surgeons, "Joint Motion: Method of Measuring and
 *    Recording", 1965, read from the chart at https://goniometer.io/range-of-motion. These are
 *    averages of ordinary people without load, so where asana goes further the entry says why.
 *  - Studies of a single joint are named at its entry.
 *  - An entry that names no source is a judgement, at least as wide as the AAOS average.
 */
import type { BoneId } from '../core/types.js';

export type Channel = 'flex' | 'abduct' | 'twist';

/** A pair of names for one movement and its way back. */
export interface MovementWords {
  /** What travel in the positive direction is called. */
  readonly positive: string;
  /** What travel in the negative direction is called. */
  readonly negative: string;
}

/** `positive` and `negative` are the anatomical terms. */
export interface Range extends MovementWords {
  readonly min: number;
  readonly max: number;
  /**
   * The same movement for a button on a phone, at most 16 characters. The words are relative to
   * the body, so they stay true when the figure is upside down: "up" is toward its head and
   * "down" toward its feet, not up and down the screen. Left and right are the figure's own.
   * Absent when no button should be offered for the movement.
   */
  readonly plain?: MovementWords;
  /** The range of a joint that is bent by no more than `upTo`. From there it grows evenly until the bend is `fullFrom`. */
  readonly straight?: { readonly min: number; readonly max: number; readonly upTo: number; readonly fullFrom: number };
  /** Where the angle is counted from, as a sentence, when clinics use another zero. */
  readonly zero?: string;
}

/** The channels a bone actually has. A missing channel is a joint that cannot do it. */
export type BoneRom = Partial<Record<Channel, Range>>;

const FLEXION = { positive: 'Flexion', negative: 'Extension' } as const;
const ABDUCTION = { positive: 'Abduction', negative: 'Adduction' } as const;
const ROTATION = { positive: 'External rotation', negative: 'Internal rotation' } as const;
const LATERAL = { positive: 'Left lateral flexion', negative: 'Right lateral flexion' } as const;
const AXIAL = {
  positive: 'Left axial rotation',
  negative: 'Right axial rotation',
  plain: { positive: 'Turn left', negative: 'Turn right' },
} as const;
const PROTRACTION = { positive: 'Protraction', negative: 'Retraction' } as const;
const ELEVATION = { positive: 'Elevation', negative: 'Depression' } as const;

const GIRDLE_ROTATION = { positive: 'Anterior rotation', negative: 'Posterior rotation' } as const;
const SHIFT_FORWARD_AND_BACK = { positive: 'Shift forward', negative: 'Shift back' } as const;
const TILT_FORWARD_AND_BACK = { positive: 'Tilt forward', negative: 'Tilt back' } as const;
const TILT_LEFT_AND_RIGHT = { positive: 'Tilt left', negative: 'Tilt right' } as const;
const BEND_AND_STRAIGHTEN = { positive: 'Bend', negative: 'Straighten' } as const;
const TURN_OUT_AND_IN = { positive: 'Turn out', negative: 'Turn in' } as const;

/** How the lower back, the upper back and the neck bend. */
const SPINE_FLEXION = { ...FLEXION, plain: { positive: 'Bend forward', negative: 'Bend back' } } as const;
const SPINE_LATERAL = { ...LATERAL, plain: { positive: 'Bend left', negative: 'Bend right' } } as const;
const FOREARM_ROTATION = { positive: 'Supination', negative: 'Pronation' } as const;

/** Knee and elbow stop at straight. The slack lets a locked-out joint sit a hair past it. */
const HINGE_SLACK = 8;

const KNEE: BoneRom = {
  // AAOS: 135. 160 is a judgement: in virasana the weight of the body folds the knee further.
  flex: { min: -HINGE_SLACK, max: 160, ...FLEXION, plain: BEND_AND_STRAIGHTEN },
  // A bent knee turns much further than a straight one. Passively it turns about 45 out and 25 in
  // between 30 and 90 of flexion, and 23 and 10 at 5: "Rotational motion of the knee", 1983,
  // https://pubmed.ncbi.nlm.nih.gov/6869656/. 30 in is a judgement. The study has no number below 5, where a
  // knee locks and turns less still, so what it found at 5 holds there.
  twist: {
    min: -30,
    max: 45,
    ...ROTATION,
    plain: { positive: 'Turn shin out', negative: 'Turn shin in' },
    straight: { min: -10, max: 23, upTo: 5, fullFrom: 30 },
  },
};
const ELBOW: BoneRom = {
  // AAOS: 150. 155 is a judgement.
  flex: { min: -HINGE_SLACK, max: 155, ...FLEXION, plain: BEND_AND_STRAIGHTEN },
  // Not the elbow: the radioulnar joints, which turn the forearm about its own length. Clinics
  // count from a thumb that points forward: AAOS has 80 each way, the CDC 91 of supination and
  // 82 of pronation for women of 20 to 44
  // (https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html). This rig rests with the palm
  // forward, which is 90 of supination and so the end. The thumb is forward at -90, and full
  // pronation is 80 beyond that.
  twist: {
    min: -170,
    max: 0,
    ...FOREARM_ROTATION,
    // The thumb, because it goes one way through the whole turn. "Palm up" is true of a bent elbow only.
    plain: { positive: 'Turn thumb out', negative: 'Turn thumb in' },
    zero: 'Counted from the palm facing forward: 90° is thumb forward, 170° is full pronation.',
  },
};
const SHOULDER: BoneRom = {
  // AAOS: 60 of extension. Purvottanasana holds upright arms behind a nearly level trunk.
  flex: { min: -80, max: 180, ...FLEXION, plain: { positive: 'Forward, then up', negative: 'Down, then back' } },
  // Not "out to the side": beyond the horizontal the arm goes up, and in again.
  abduct: { min: -40, max: 180, ...ABDUCTION, plain: { positive: 'Away from body', negative: 'Toward body' } },
  twist: { min: -90, max: 90, ...ROTATION, plain: TURN_OUT_AND_IN },
};
const HIP: BoneRom = {
  // AAOS: 120 of flexion, 30 of extension, 45 of abduction. Healthy dancers average 145 of flexion
  // (https://pmc.ncbi.nlm.nih.gov/articles/PMC4970843/). 50 back for hanumanasana and 90 out for
  // upavistha konasana are judgements.
  flex: { min: -50, max: 145, ...FLEXION, plain: { positive: 'Toward chest', negative: 'Away from chest' } },
  abduct: { min: -30, max: 90, ...ABDUCTION, plain: { positive: 'Out to the side', negative: 'To the middle' } },
  // AAOS: 45 each way. Ballet students aged 5 to 22 average 60 outward (SD 7.5) and 43.5 inward
  // (SD 11.3), passively (https://pmc.ncbi.nlm.nih.gov/articles/PMC12054260/): 75 and 65 are
  // about two deviations above. A Lotus needs about 105 in this rig, and no source gives a hip alone that much: `MOST_TURNED_OUT`.
  twist: { min: -65, max: 75, ...ROTATION, plain: TURN_OUT_AND_IN },
};

/**
 * As far as a leg turns out when its knee is folded, all of it counted at the hip, because the knee of the rig gives nothing to the
 * side. In a body the knee and the ankle help: `folded-leg.ts`. Teachers name 115 for a Lotus whose knees do not turn
 * (https://www.yoganatomy.com/lotus-pose-anatomically-possible/). It is a judgement and no measurement, 40 beyond the hip.
 */
export const MOST_TURNED_OUT = 115;

const ANKLE: BoneRom = {
  // Zero is a foot flat on the floor under an upright shin. AAOS: 20 up, 50 down, without load.
  // In a lunge ordinary adults average 40 up (SD 8,
  // https://pmc.ncbi.nlm.nih.gov/articles/PMC5985059/); ballet students average 70 down (SD 7.5,
  // https://pmc.ncbi.nlm.nih.gov/articles/PMC12054260/). Both limits are two deviations above.
  // Vajrasana needs 70: the foot rests 20 below the horizontal and lies flat behind the shin.
  flex: {
    min: -85,
    max: 55,
    positive: 'Dorsiflexion',
    negative: 'Plantarflexion',
    plain: { positive: 'Toes to shin', negative: 'Point toes' },
  },
  // Turns the toes out and in. Eversion and inversion tip the sole instead: a roll along the foot.
  abduct: { min: -30, max: 20, ...ABDUCTION, plain: { positive: 'Toes out', negative: 'Toes in' } },
  // AAOS: 15 out, 35 in.
  twist: {
    min: -35,
    max: 15,
    positive: 'Eversion',
    negative: 'Inversion',
    plain: { positive: 'Turn sole out', negative: 'Turn sole in' },
  },
};
const WRIST: BoneRom = {
  // AAOS: 70 of extension, without load. A flat hand under an upright forearm, as in every
  // plank and arm balance, is 90.
  flex: { min: -90, max: 80, ...FLEXION, plain: { positive: 'Bend to palm', negative: 'Bend back' } },
  // The palm faces forward at rest, so away from the midline is toward the thumb.
  abduct: {
    min: -30,
    max: 20,
    positive: 'Radial deviation',
    negative: 'Ulnar deviation',
    plain: { positive: 'To the thumb', negative: 'To little finger' },
  },
  // No muscle turns the hand on the forearm, but a fixed hand gives way by 17 each way on
  // average: Gupta and Moosawi 2005, https://doi.org/10.1016/j.clinbiomech.2004.09.014.
  // No plain words: nobody does this on purpose, and the forearm has the buttons that turn the hand.
  twist: { min: -20, max: 20, ...FOREARM_ROTATION },
};
const SHOULDER_GIRDLE: BoneRom = {
  flex: { min: -20, max: 20, ...PROTRACTION, plain: SHIFT_FORWARD_AND_BACK },
  abduct: { min: -15, max: 30, ...ELEVATION, plain: { positive: 'Toward ear', negative: 'Away from ear' } },
  // The collarbone rolls back about its length as the arm rises: 31 on average (Ludewig 2009,
  // https://doi.org/10.2106/JBJS.G.01483), 20 to 40 in all
  // (https://www.kenhub.com/en/library/anatomy/sternoclavicular-joint). Forward from rest it
  // hardly rolls; 10 is a judgement.
  twist: { min: -40, max: 10, ...GIRDLE_ROTATION, plain: TILT_FORWARD_AND_BACK },
};
/**
 * One half of the pelvis: it carries its hip joint forward or back, and hikes or drops it.
 * The 20 forward, back, up and down is not motion inside the pelvis, whose joints give about 2.
 * It stands for the whole pelvis turning or tilting over the other leg, so prefer the `pelvis`
 * bone for that.
 */
const PELVIC_GIRDLE: BoneRom = {
  flex: { min: -20, max: 20, ...PROTRACTION, plain: SHIFT_FORWARD_AND_BACK },
  abduct: { min: -20, max: 20, ...ELEVATION, plain: { positive: 'Toward ribs', negative: 'Away from ribs' } },
  // The sacroiliac joint turns about 2 on average, and more than 6 is called pathological:
  // Kissling and Jacob 1996, https://pubmed.ncbi.nlm.nih.gov/8919124/.
  twist: { min: -6, max: 6, ...GIRDLE_ROTATION, plain: TILT_FORWARD_AND_BACK },
};

/**
 * The neck, which the rig splits between the `neck` bone and the `head` bone. Only the two
 * together mean anything, since either bone alone can be innocent while the pair is
 * impossible, so `neck.ts` measures the head against the chest and allows the sum of both.
 * That sum is 70 forward, 85 back, 90 to each side in rotation, and 55 in lateral flexion.
 * AAOS has 45, 45, 60 and 45. Young adults average 47 forward and 68 back
 * (https://pmc.ncbi.nlm.nih.gov/articles/PMC9967952/) and about 80 in rotation
 * (https://pubmed.ncbi.nlm.nih.gov/11853078/). 90 is a judgement for a trained neck.
 */
const NECK: BoneRom = {
  flex: { min: -50, max: 50, ...SPINE_FLEXION },
  abduct: { min: -45, max: 45, ...SPINE_LATERAL },
  twist: { min: -50, max: 50, ...AXIAL },
};
const HEAD: BoneRom = {
  flex: { min: -35, max: 20, ...FLEXION, plain: { positive: 'Tuck chin', negative: 'Lift chin' } },
  abduct: { min: -10, max: 10, ...LATERAL, plain: TILT_LEFT_AND_RIGHT },
  twist: { min: -40, max: 40, ...AXIAL },
};
/**
 * The trunk, in its two halves. The lumbar spine flexes and extends freely and
 * barely rotates at all - its facets are built to resist it. The thorax is the
 * opposite: the ribs hold it, so it bends little and rotates well. Together they
 * come to the range the old single bone claimed, and separately they are the
 * reason a backbend has somewhere to arch that is not the neck.
 */
const LUMBAR: BoneRom = {
  flex: { min: -30, max: 60, ...SPINE_FLEXION },
  abduct: { min: -25, max: 25, ...SPINE_LATERAL },
  twist: { min: -10, max: 10, ...AXIAL },
};
const THORAX: BoneRom = {
  flex: { min: -35, max: 35, ...SPINE_FLEXION },
  abduct: { min: -25, max: 25, ...SPINE_LATERAL },
  twist: { min: -35, max: 35, ...AXIAL },
};

const PELVIS: BoneRom = {
  flex: { min: -30, max: 30, positive: 'Anterior tilt', negative: 'Posterior tilt', plain: TILT_FORWARD_AND_BACK },
  abduct: { min: -20, max: 20, ...LATERAL, plain: TILT_LEFT_AND_RIGHT },
  twist: { min: -30, max: 30, ...AXIAL },
};

export const ROM: Record<BoneId, BoneRom> = {
  pelvis: PELVIS,
  spine: LUMBAR,
  thorax: THORAX,
  neck: NECK,
  head: HEAD,
  clavicleL: SHOULDER_GIRDLE,
  clavicleR: SHOULDER_GIRDLE,
  upperArmL: SHOULDER,
  upperArmR: SHOULDER,
  forearmL: ELBOW,
  forearmR: ELBOW,
  handL: WRIST,
  handR: WRIST,
  hipL: PELVIC_GIRDLE,
  hipR: PELVIC_GIRDLE,
  thighL: HIP,
  thighR: HIP,
  shinL: KNEE,
  shinR: KNEE,
  footL: ANKLE,
  footR: ANKLE,
};

/** How far a joint goes on one channel while it is bent by `flex`. A bone without that channel has no range. */
export const rangeAt = (bone: BoneId, channel: Channel, flex: number): Range | undefined => {
  const range = ROM[bone][channel];
  if (range?.straight === undefined) return range;
  const { min, max, upTo, fullFrom } = range.straight;
  const share = Math.min(1, Math.max(0, (flex - upTo) / (fullFrom - upTo)));
  return { ...range, min: min + share * (range.min - min), max: max + share * (range.max - max) };
};

export const CHANNELS: readonly Channel[] = ['flex', 'abduct', 'twist'];

/** The channels this bone has, in a stable order. */
export const channelsOf = (bone: BoneId): readonly Channel[] =>
  CHANNELS.filter((c) => ROM[bone][c] !== undefined);

/** True when the joint bends on one axis only - a knee, an elbow. It may still turn about its length. */
export const isHinge = (bone: BoneId): boolean => ROM[bone].abduct === undefined;

/** "Flexion" or "Extension", depending on which way you are going. */
export const termFor = (bone: BoneId, channel: Channel, value: number): string | null => {
  const range = ROM[bone][channel];
  if (range === undefined) return null;
  return value < 0 ? range.negative : range.positive;
};
