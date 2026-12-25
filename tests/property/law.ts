import * as fc from 'fast-check';
import { test } from 'vitest';

/*
 * How the laws are run. The seed is fixed, so everybody sees the same documents and CI is never red by chance. To look
 * further, give another seed or more runs:
 *
 *   PROPERTY_SEED=7 PROPERTY_RUNS=5000 npx vitest run tests/property
 *
 * A failure prints the smallest document that breaks the law, and its seed.
 */

const SEED = 20261225;
const RUNS = 100;

/**
 * Making a failing document smaller can go on for ever, so it ends here with the smallest one found until then. A law that
 * holds needs a small part of this. The test runner waits a little longer, or its own message would come first.
 */
const LIMIT_MS = 20_000;
const GRACE_MS = 10_000;

const wholeNumber = (name: string, usual: number): number => {
  const given = process.env[name];
  if (given === undefined) return usual;
  if (!/^\d+$/.test(given) || Number(given) === 0) throw new Error(`${name} is a whole number from 1 on, not "${given}"`);
  return Number(given);
};

export const seed = wholeNumber('PROPERTY_SEED', SEED);
export const runs = wholeNumber('PROPERTY_RUNS', RUNS);

const limitMs = LIMIT_MS * Math.max(1, runs / RUNS);

/** Lets the worker answer the test runner between two documents. */
const breathe = (): Promise<void> => new Promise((resolve) => { setImmediate(resolve); });

/** A test that a law holds for every value. The law says that it is broken by throwing, as `expect` does. */
export const law = <Value>(name: string, values: fc.Arbitrary<Value>, holds: (value: Value) => void | Promise<void>): void => {
  const property = fc.property(values, async (value) => {
    await breathe();
    await holds(value);
  });
  const plugins = [fc.interruptAfterTimeLimit(limitMs, { failOnInterrupt: true })];
  test(name, () => fc.assert(property, { seed, numRuns: runs, plugins }), limitMs + GRACE_MS);
};
