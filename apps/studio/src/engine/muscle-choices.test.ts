import { readFileSync } from 'node:fs';
import { MUSCLE_IDS, parseAuthoredPose, serializePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { isNamed, MUSCLE_GROUPS, withMuscleToggled } from './muscle-choices.js';

const bare = parseAuthoredPose('asanakit: 4\nkind: pose\nid: t\nname: T\n');

describe('the muscles of an asana', () => {
  it('have a key in the colours of the engine', () => {
    const tokens = readFileSync(new URL('../../../../docs/design/tokens.css', import.meta.url), 'utf8');
    const { engaged, stretched } = STYLES.anatomy.muscles;
    expect(tokens).toContain(`--working: ${engaged};`);
    expect(tokens).toContain(`--stretched: ${stretched};`);
  });

  it('are all there, each in one group', () => {
    expect(MUSCLE_GROUPS.flatMap(({ muscles }) => muscles.map(({ id }) => id)).toSorted()).toEqual([...MUSCLE_IDS].toSorted());
    expect(MUSCLE_GROUPS.map(({ label }) => label)).toEqual(['Upper body', 'Trunk', 'Lower body']);
  });

  const engaged = { work: 'engaged', side: 'both' } as const;
  const [left, right] = [{ ...engaged, side: 'left' }, { ...engaged, side: 'right' }] as const;

  it('are named and taken out again, for each kind of work by itself', () => {
    const named = withMuscleToggled(bare, engaged, 'gluteus');
    expect([isNamed(bare, engaged, 'gluteus'), isNamed(named, engaged, 'gluteus'), isNamed(named, { ...engaged, work: 'stretched' }, 'gluteus')]).toEqual([false, true, false]);
    expect(serializePose(named)).toContain('gluteus');
    expect(isNamed(withMuscleToggled(named, engaged, 'gluteus'), engaged, 'gluteus')).toBe(false);
  });

  it('can be named on one side, and both sides together are the muscle again', () => {
    const one = withMuscleToggled(bare, left, 'quadriceps');
    expect(one.muscles?.engaged).toEqual(['quadricepsL']);
    expect([left, right, engaged].map((aim) => isNamed(one, aim, 'quadriceps'))).toEqual([true, false, 'mixed']);
    expect(withMuscleToggled(one, right, 'quadriceps').muscles?.engaged).toEqual(['quadriceps']);
    expect(withMuscleToggled(one, engaged, 'quadriceps').muscles?.engaged).toEqual(['quadriceps']);
    expect(withMuscleToggled(one, left, 'quadriceps').muscles?.engaged).toEqual([]);
  });

  it('keep the other side when one is taken out', () => {
    const both = withMuscleToggled(bare, engaged, 'quadriceps');
    expect(withMuscleToggled(both, left, 'quadriceps').muscles?.engaged).toEqual(['quadricepsR']);
  });

  it('have no side in the middle of the body', () => {
    const belly = withMuscleToggled(bare, left, 'rectusAbdominis');
    expect(belly.muscles?.engaged).toEqual(['rectusAbdominis']);
    expect([left, right, engaged].map((aim) => isNamed(belly, aim, 'rectusAbdominis'))).toEqual([true, true, true]);
    expect(withMuscleToggled(belly, right, 'rectusAbdominis').muscles?.engaged).toEqual([]);
  });
});
