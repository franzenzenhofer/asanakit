import { BREATHS, DRISHTI_IDS, parseAuthoredPose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { chosenDetail, cuesText, detailChoices, withChoice, withCues, withSanskrit } from './details.js';
import { completePose } from './work.js';

const written = (body = ''): PoseSpecInput => parseAuthoredPose(`asanakit: 3\nkind: pose\nid: t\nname: Warrior\n${body}`);
const base = written('sanskrit: Virabhadrasana\ncues: [Press the feet, Look ahead]\nbreath: exhale\ndifficulty: 2\n');

describe('the details of an asana', () => {
  it('takes one cue from each line, and none from an empty one', () => {
    expect(withCues(base, ' Bend the knee \n\n\r\nLift the arms\n', base).cues).toEqual(['Bend the knee', 'Lift the arms']);
    expect(cuesText(base)).toBe('Press the feet\nLook ahead');
    expect(cuesText(written())).toBe('');
  });

  it('gives a cleared field the value of the base', () => {
    const own = { ...base, sanskrit: 'Other', cues: ['Other'] };
    expect(withSanskrit(own, '  ', base)).toEqual({ ...own, sanskrit: 'Virabhadrasana' });
    expect(withCues(own, ' \n ', base)).toEqual({ ...own, cues: base.cues });
  });

  it('takes a cleared field out where there is no base, or the base says nothing', () => {
    for (const from of [undefined, written()]) {
      expect(withSanskrit(base, '', from)).not.toHaveProperty('sanskrit');
      expect(withCues(base, '', from)).not.toHaveProperty('cues');
      expect(withChoice(base, 'breath', 'unsaid', from)).not.toHaveProperty('breath');
    }
  });

  it('keeps out of a pasted text what no file can hold', () => {
    const pasted = withCues(withSanskrit(base, 'Vira\u0000bhadra\u000B', base), 'Bend\u0007\tnow\uFFFE', base);
    expect([pasted.sanskrit, pasted.cues]).toEqual(['Vira bhadra', ['Bend now']]);
    expect(() => completePose(pasted)).not.toThrow();
  });

  it('offers every value of the format, each in words, and each can be chosen', () => {
    const sizes = { breath: BREATHS.length, drishti: DRISHTI_IDS.length, difficulty: 5 };
    for (const key of ['breath', 'drishti', 'difficulty'] as const) {
      const choices = detailChoices(key, undefined);
      expect(choices).toHaveLength(sizes[key] + 1);
      for (const { value, label } of choices) {
        const next = withChoice(written(), key, value, undefined);
        expect(chosenDetail(next, key)).toBe(value);
        expect(() => completePose(next)).not.toThrow();
        expect(label).toMatch(/^[A-Z][a-z0-9 ]+$/);
      }
    }
  });

  it('marks the value of the base, and offers to say nothing only where the base says nothing', () => {
    expect(detailChoices('breath', base).map(({ label }) => label)).toEqual(['Inhale', 'Exhale, as in Warrior', 'Hold the breath', 'Breathe freely']);
    expect(detailChoices('difficulty', base)[1]?.label).toBe('Level 2, as in Warrior');
    expect(detailChoices('drishti', base)[0]?.label).toBe('Not said');
  });
});
