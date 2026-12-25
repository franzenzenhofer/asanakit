/**
 * Move a value onto a fixed grid.
 *
 * Math.sin and its relatives may differ in the last bit between processors, so
 * two depths that are equal by symmetry come out 1e-17 apart, in an order that
 * depends on the machine. On a grid far finer than anything drawn they are equal
 * again. Negative zero becomes zero, because Math.atan2 tells the two apart.
 */
export const snap = (value: number, stepsPerUnit: number): number =>
  Math.round(value * stepsPerUnit) / stepsPerUnit + 0;
