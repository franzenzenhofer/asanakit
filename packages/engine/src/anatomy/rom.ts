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
 *    standing, arms down, palms forward.
 *
 * `rom-direction.test.ts` moves every bone and proves each word.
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

export interface Range {
  readonly min: number;
  readonly max: number;
  /** What travel in the positive direction is called. */
  readonly positive: string;
  /** What travel in the negative direction is called. */
  readonly negative: string;
  /** Where the angle is counted from, as a sentence, when clinics use another zero. */
  readonly zero?: string;
}

/** The channels a bone actually has. A missing channel is a joint that cannot do it. */
export type BoneRom = Partial<Record<Channel, Range>>;

const FLEXION = { positive: 'Flexion', negative: 'Extension' } as const;
const ABDUCTION = { positive: 'Abduction', negative: 'Adduction' } as const;
const ROTATION = { positive: 'External rotation', negative: 'Internal rotation' } as const;
const LATERAL = { positive: 'Left lateral flexion', negative: 'Right lateral flexion' } as const;
const AXIAL = { positive: 'Left axial rotation', negative: 'Right axial rotation' } as const;
const PROTRACTION = { positive: 'Protraction', negative: 'Retraction' } as const;
const ELEVATION = { positive: 'Elevation', negative: 'Depression' } as const;

const GIRDLE_ROTATION = { positive: 'Anterior rotation', negative: 'Posterior rotation' } as const;
const FOREARM_ROTATION = { positive: 'Supination', negative: 'Pronation' } as const;

/** Knee and elbow stop at straight. The slack lets a locked-out joint sit a hair past it. */
const HINGE_SLACK = 8;

const KNEE: BoneRom = {
  // AAOS: 135. 160 is a judgement: in virasana the weight of the body folds the knee further.
  flex: { min: -HINGE_SLACK, max: 160, ...FLEXION },
  // A bent knee turns much further than a straight one, which one range cannot say. Passively it
  // turns about 45 out and 25 in between 30 and 90 of flexion, and 23 and 10 at 5: "Rotational
  // motion of the knee", 1983, https://pubmed.ncbi.nlm.nih.gov/6869656/. 30 in is a judgement.
  twist: { min: -30, max: 45, ...ROTATION },
};
const ELBOW: BoneRom = {
  // AAOS: 150. 155 is a judgement.
  flex: { min: -HINGE_SLACK, max: 155, ...FLEXION },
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
    zero: 'Counted from the palm facing forward: 90° is thumb forward, 170° is full pronation.',
  },
};
const SHOULDER: BoneRom = {
  // AAOS: 60 of extension. Purvottanasana holds upright arms behind a nearly level trunk.
  flex: { min: -80, max: 180, ...FLEXION },
  abduct: { min: -40, max: 180, ...ABDUCTION },
  twist: { min: -90, max: 90, ...ROTATION },
};
const HIP: BoneRom = {
  // AAOS: 120 of flexion, 30 of extension, 45 of abduction. Healthy dancers average 145 of flexion
  // (https://pmc.ncbi.nlm.nih.gov/articles/PMC4970843/). 50 back for hanumanasana and 90 out for
  // upavistha konasana are judgements.
  flex: { min: -50, max: 145, ...FLEXION },
  abduct: { min: -30, max: 90, ...ABDUCTION },
  // AAOS: 45 each way. Ballet students aged 5 to 22 average 60 outward (SD 7.5) and 43.5 inward
  // (SD 11.3), passively (https://pmc.ncbi.nlm.nih.gov/articles/PMC12054260/): 75 and 65 are
  // about two deviations above.
  twist: { min: -65, max: 75, ...ROTATION },
};
const ANKLE: BoneRom = {
  // Zero is a foot flat on the floor under an upright shin. AAOS: 20 up, 50 down, without load.
  // In a lunge ordinary adults average 40 up (SD 8,
  // https://pmc.ncbi.nlm.nih.gov/articles/PMC5985059/); ballet students average 70 down (SD 7.5,
  // https://pmc.ncbi.nlm.nih.gov/articles/PMC12054260/). Both limits are two deviations above.
  // Vajrasana needs 70: the foot rests 20 below the horizontal and lies flat behind the shin.
  flex: { min: -85, max: 55, positive: 'Dorsiflexion', negative: 'Plantarflexion' },
  // Turns the toes out and in. Eversion and inversion tip the sole instead: a roll along the foot.
  abduct: { min: -30, max: 20, ...ABDUCTION },
  // AAOS: 15 out, 35 in.
  twist: { min: -35, max: 15, positive: 'Eversion', negative: 'Inversion' },
};
const WRIST: BoneRom = {
  // AAOS: 70 of extension, without load. A flat hand under an upright forearm, as in every
  // plank and arm balance, is 90.
  flex: { min: -90, max: 80, ...FLEXION },
  // The palm faces forward at rest, so away from the midline is toward the thumb.
  abduct: { min: -30, max: 20, positive: 'Radial deviation', negative: 'Ulnar deviation' },
  // No muscle turns the hand on the forearm, but a fixed hand gives way by 17 each way on
  // average: Gupta and Moosawi 2005, https://doi.org/10.1016/j.clinbiomech.2004.09.014.
  twist: { min: -20, max: 20, ...FOREARM_ROTATION },
};
const SHOULDER_GIRDLE: BoneRom = {
  flex: { min: -20, max: 20, ...PROTRACTION },
  abduct: { min: -15, max: 30, ...ELEVATION },
  // The collarbone rolls back about its length as the arm rises: 31 on average (Ludewig 2009,
  // https://doi.org/10.2106/JBJS.G.01483), 20 to 40 in all
  // (https://www.kenhub.com/en/library/anatomy/sternoclavicular-joint). Forward from rest it
  // hardly rolls; 10 is a judgement.
  twist: { min: -40, max: 10, ...GIRDLE_ROTATION },
};
/**
 * One half of the pelvis: it carries its hip joint forward or back, and hikes or drops it.
 * The 20 forward, back, up and down is not motion inside the pelvis, whose joints give about 2.
 * It stands for the whole pelvis turning or tilting over the other leg, so prefer the `pelvis`
 * bone for that.
 */
const PELVIC_GIRDLE: BoneRom = {
  flex: { min: -20, max: 20, ...PROTRACTION },
  abduct: { min: -20, max: 20, ...ELEVATION },
  // The sacroiliac joint turns about 2 on average, and more than 6 is called pathological:
  // Kissling and Jacob 1996, https://pubmed.ncbi.nlm.nih.gov/8919124/.
  twist: { min: -6, max: 6, ...GIRDLE_ROTATION },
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
  flex: { min: -50, max: 50, ...FLEXION },
  abduct: { min: -45, max: 45, ...LATERAL },
  twist: { min: -50, max: 50, ...AXIAL },
};
const HEAD: BoneRom = {
  flex: { min: -35, max: 20, ...FLEXION },
  abduct: { min: -10, max: 10, ...LATERAL },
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
  flex: { min: -30, max: 60, ...FLEXION },
  abduct: { min: -25, max: 25, ...LATERAL },
  twist: { min: -10, max: 10, ...AXIAL },
};
const THORAX: BoneRom = {
  flex: { min: -35, max: 35, ...FLEXION },
  abduct: { min: -25, max: 25, ...LATERAL },
  twist: { min: -35, max: 35, ...AXIAL },
};

export const ROM: Record<BoneId, BoneRom> = {
  pelvis: { flex: { min: -30, max: 30, positive: 'Anterior tilt', negative: 'Posterior tilt' }, abduct: { min: -20, max: 20, ...LATERAL }, twist: { min: -30, max: 30, ...AXIAL } },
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
