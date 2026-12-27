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
 * The largest scale of a figure, and how far from the middle of the room it can be put along each axis, in statures. Together
 * they keep every point of a figure within 128 of the middle. There a number of single precision, which is what a model file
 * and a graphics card hold, is exact to 0.000008: less than the 0.00001 that `docs/spec/PROMISE.md` gives a model on another
 * machine. Our own numbers have double precision and are exact to a millionth of a millionth.
 */
export const LARGEST_SCALE = 10;
export const FARTHEST_PLACE = 100;

/**
 * The largest measure of a thing in the room and of a mark in the picture, in statures: 24 metres on a person. A mat of the
 * usual length for the largest figure is 13.5 long. And a chair with a seat and a back as high as this, that stands as high as
 * a thing can stand, still ends at 128.
 */
export const LARGEST_SIZE = 14;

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
