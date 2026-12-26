/*
 * What a number in a file can be. The law: whatever can be read can be read again after
 * writing. Writing rounds, so no limit of the schema may lie between two numbers a file
 * can hold, where a valid value would round to the wrong side of it.
 */

/** A millionth of a degree or of the body's height: a thousand times finer than anything visible. */
const DECIMALS = 6;

/** The number as a file holds it. Adding zero turns a negative zero into zero. */
export const roundedForFile = (value: number): number => Number(value.toFixed(DECIMALS)) + 0;

/** The number on the other side of zero. Subtracting keeps a zero positive; a negative zero would reach the file as "-0". */
export const reflected = (value: number): number => 0 - value;

/**
 * The smallest width, length or scale. "More than 0" would be no limit a file can hold:
 * 0.0000004 is more than 0 and is written as 0. This is a sixth of a millimetre on a person.
 */
export const SMALLEST_SIZE = 0.0001;

/**
 * A bone aimed EXACTLY straight up or straight down has no azimuth: every compass
 * direction leads to the same point, so a number there would do nothing. (One degree
 * off, at elevation 89, the azimuth is real again and does exactly what it says.)
 * How the bone is turned there is said with `twist`.
 */
export const POLE_ELEVATION = 90;

/** The smallest elevation that is written as 90. */
export const FIRST_AT_POLE = 89.9999995;

/** Straight up or down, as a file would say it: 89.9999999 is written as 90, so it is the pole already. */
export const isAtPole = (elevation: number): boolean => Math.abs(elevation) >= FIRST_AT_POLE;

/** The largest number that is written as 0. */
export const LAST_AT_ZERO = 5e-7;
