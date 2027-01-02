import { RELATION_LIMITS, type RelationId } from '../format/relations.js';
import type { ExpectData, OrderData } from './issue.js';

/* The sentences about a false entry of `expect`. Each names the entry the way an error in a file does: `expect.0`. */

/** The most decimals a measured value has. */
const MOST_DECIMALS = 6;

const roundLimit = (limit: number): number => Number(limit.toFixed(MOST_DECIMALS));

/** A number and what it is compared with, in as few digits as still tell the two apart: 0.144 is over a limit of 0.14. */
const toldApart = (measured: number, limit: number, fewest: number): readonly [string, string] => {
  let decimals = fewest;
  while (decimals < MOST_DECIMALS && measured.toFixed(decimals) === limit.toFixed(decimals)) decimals += 1;
  return [String(Number(measured.toFixed(decimals))), String(roundLimit(limit))];
};

/** 12 degrees to the left. */
const turned = (degrees: string): string => `${degrees.replace('-', '')}° to the ${degrees.startsWith('-') ? 'right' : 'left'}`;

type Words = (measured: string, limit: string) => string;

const offItsWay: Words = (measured, limit) => `seen from above that way is ${measured}° off, and at most ${limit}° is allowed`;

/** What was measured and what the limit is, for each relation. */
const WORDS: Readonly<Record<RelationId, Words>> = {
  touch: (measured, limit) => `they are ${measured} apart, and at most ${limit} is allowed`,
  apart: (measured, limit) => `they are ${measured} apart, and at least ${limit} is needed`,
  onFloor: (measured, limit) => `it is ${measured} away from the floor, and at most ${limit} is allowed`,
  offFloor: (measured, limit) => `its height is ${measured}, and at least ${limit} is needed`,
  level: (measured, limit) => `their heights differ by ${measured}, and at most ${limit} is allowed`,
  stacked: (measured, limit) => `seen from above they are ${measured} apart, and at most ${limit} is allowed`,
  straight: (measured, limit) => `it is bent ${measured}°, and at most ${limit}° is allowed`,
  bent: (measured, limit) => `it is bent ${measured}°, and at least ${limit}° is needed`,
  twist: (measured, limit) => `the shoulders are turned ${turned(measured)} against the hips, and at least ${turned(limit)} is needed`,
  faces: (measured, limit) => `the front of the trunk is ${measured}° away from that, and at most ${limit}° is allowed`,
  forward: offItsWay,
  backward: offItsWay,
  leftward: offItsWay,
  rightward: offItsWay,
};

const written = (value: unknown): string => (Array.isArray(value) ? `[${value.join(', ')}]` : String(value));

const isAngle = (relation: RelationId): boolean => relation === 'twist' || relation === 'faces' || RELATION_LIMITS[relation]?.unit === 'degree';

const nothingToMeasure = (relation: RelationId): string => {
  if (relation === 'faces') return 'the shoulders are on the line of the trunk, so it has no front';
  if (relation === 'twist') return 'the shoulders or the hips are on the line of the trunk, so nothing shows a turn';
  return 'the one is straight over the other, so it goes no way';
};

export const claimFalse = ({ index, claim, relation, measured, limit }: ExpectData): string => {
  const words = measured === null ? nothingToMeasure(relation) : WORDS[relation](...toldApart(measured, limit, isAngle(relation) ? 0 : 2));
  return `"expect.${index}" is false, ${relation}: ${written(claim[relation])}. In the figure ${words}.`;
};

export const wrongOrder = ({ index, upper, lower, drop }: OrderData): string => {
  const place = drop === 0 ? 'as high as' : `${Number(drop.toPrecision(2))} below`;
  return `"expect.${index}" is false, stacked: [${upper}, ${lower}]. In the figure "${upper}" is ${place} "${lower}", and it must be above it.`;
};
