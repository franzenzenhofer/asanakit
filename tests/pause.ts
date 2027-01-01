/**
 * After every test, in every package and in the Studio, its worker may answer the test runner. A file with many tests that only calculate would
 * block it otherwise, and on a loaded machine with coverage the runner gives up after a minute. One test that runs long
 * pauses in between: `tests/render/breathe.ts`.
 */
import { afterEach } from 'vitest';
import { breathe } from './render/breathe.js';

afterEach(breathe);
