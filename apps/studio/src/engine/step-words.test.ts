import { expandSheet, parseSheet } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { practiceWords, readWords, roundsWords, spokenStep, stepWordsOf, type StepWords } from './step-words.js';

const step = (more: Partial<StepWords> = {}): StepWords => ({ numbers: [7], name: 'Warrior II', sides: [], ...more });

const stepsOf = (lines: string): ReturnType<typeof expandSheet> => expandSheet(parseSheet(
  `asanakit: 4\nkind: sheet\nid: monday\nname: Monday\nsections:\n  - name: Practice\n    steps:\n      - ${lines}\nposes: [{ id: warrior, name: Warrior II, shows: right }]\n`,
));

describe('a step, read aloud', () => {
  it('reads as the concept says it', () => {
    expect(spokenStep(step({ sides: ['right'], hold: { breaths: 5 } }))).toBe('Step 7, Warrior II, right side, 5 breaths.');
  });

  it('names both sides in their order, and both numbers it has on paper', () => {
    expect(spokenStep(step({ numbers: [7, 8], sides: ['right', 'left'], hold: { breaths: 5 } }), 'front view'))
      .toBe('Steps 7 and 8, Warrior II, front view, right then left, 5 breaths each.');
  });

  it('ends with the note as a sentence of its own', () => {
    expect(spokenStep(step({ breath: 'free', note: 'Soft knees.' }))).toBe('Step 7, Warrior II, breathe freely. Soft knees.');
  });
});

describe('the line beside the name of a step', () => {
  it.each<[string, Partial<StepWords>]>([
    ['R + L, 5 breaths, exhale', { sides: ['right', 'left'], hold: { breaths: 5 }, breath: 'exhale' }],
    ['L, 1 breath', { sides: ['left'], hold: { breaths: 1 } }],
    ['Inhale', { breath: 'inhale' }],
    ['', {}],
  ])('is "%s"', (words, more) => {
    expect(practiceWords(step(more))).toBe(words);
  });

  it.each([
    [1, '1 second'], [45, '45 seconds'], [60, '1 minute'], [90, '90 seconds'], [120, '2 minutes'], [300, '5 minutes'], [150, '2 minutes 30 seconds'],
  ])('says %i seconds as "%s"', (seconds, words) => {
    expect(practiceWords(step({ hold: { seconds } }))).toBe(words);
  });
});

describe('the line below the name on a page with room for words', () => {
  it.each<[string, Partial<StepWords>]>([
    ['Right then left, 5 breaths each, exhale', { sides: ['right', 'left'], hold: { breaths: 5 }, breath: 'exhale' }],
    ['Left side, 1 breath', { sides: ['left'], hold: { breaths: 1 } }],
    ['', {}],
  ])('is "%s"', (words, more) => {
    expect(readWords(step(more))).toBe(words);
  });
});

describe('what a sheet says about a step', () => {
  it('is taken from its figures, and both sides are one step', () => {
    expect(stepWordsOf(stepsOf('{ pose: warrior, side: both, count: 5, breath: exhale, note: Slowly, label: Fighter }'), 3)).toEqual({
      numbers: [3, 4], name: 'Fighter', sides: ['right', 'left'], hold: { breaths: 5 }, breath: 'exhale', note: 'Slowly',
    });
  });

  it('is no hold when it is the one breath that every step has, and no side when nobody asked for one', () => {
    expect(stepWordsOf(stepsOf('{ pose: warrior }'), 1)).toEqual({ numbers: [1], name: 'Warrior II', sides: [] });
    expect(stepWordsOf(stepsOf('{ pose: warrior, seconds: 1 }'), 1)).toMatchObject({ hold: { seconds: 1 } });
  });

  it('needs a figure', () => {
    expect(() => stepWordsOf([], 1)).toThrow('a step without a figure');
  });
});

it('a section that is practised more than once says how often', () => {
  expect([1, 2, 3].map(roundsWords)).toEqual([undefined, '2 rounds', '3 rounds']);
});
