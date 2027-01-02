import { describe, expect, it } from 'vitest';
import { assertGreen, type GatesRun } from '../../scripts/green-run.js';

const COMMIT = 'a'.repeat(40);
const run = (change: Partial<GatesRun> = {}): GatesRun =>
  ({ headSha: COMMIT, status: 'completed', conclusion: 'success', url: 'https://github.com/run/1', ...change });

describe('the run of the gates on GitHub', () => {
  it('lets a commit go live when it is green', () => {
    expect(() => assertGreen([run()], COMMIT)).not.toThrow();
  });

  it('refuses when there is none, also when another commit has a green one', () => {
    expect(() => assertGreen([], COMMIT)).toThrow(/no run for a{40}: wait/);
    expect(() => assertGreen([run({ headSha: 'b'.repeat(40) })], COMMIT)).toThrow(/no run for a{40}: wait/);
  });

  it.each(['queued', 'in_progress'])('refuses while it is %s, and says where to look', (status) => {
    expect(() => assertGreen([run({ status, conclusion: '' })], COMMIT)).toThrow(/still run on GitHub, see https:.*run\/1: wait/);
  });

  it.each(['failure', 'cancelled', 'timed_out'])('refuses when it ended with %s', (conclusion) => {
    expect(() => assertGreen([run({ conclusion })], COMMIT)).toThrow(new RegExp(`not green on GitHub \\(${conclusion}\\)`));
  });

  it('counts the newest run of the commit', () => {
    expect(() => assertGreen([run({ conclusion: 'failure' }), run()], COMMIT)).toThrow(/not green/);
    expect(() => assertGreen([run(), run({ conclusion: 'failure' })], COMMIT)).not.toThrow();
  });
});
