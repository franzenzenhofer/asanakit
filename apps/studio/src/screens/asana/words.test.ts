import { describe, expect, it } from 'vitest';
import { poseText } from '../../../tests/store-documents.js';
import { libraryPose, libraryPoses } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import { MUSCLE_ENTRIES, MUSCLE_GROUPS, muscleAndSide, type MuscleSide } from '../../engine/muscle-choices.js';
import type { FigureView } from '../../engine/render.js';
import { kindWords, muscleWords, partsOf, practiceLine } from './words.js';

const warrior = libraryPose('virabhadrasana-b')?.pose;
if (warrior === undefined) throw new Error('no Warrior II');

/** It says nothing about itself. */
const bare = listWork({ text: poseText('bare', 'Bare') }).pose;
if (bare === undefined) throw new Error('no asana');

describe('the facts of an asana', () => {
  it('are its family and level', () => {
    expect(kindWords(warrior)).toBe('Standing, level 3');
    expect(kindWords({ ...bare, family: 'arm-balance' })).toBe('Arm balance');
    expect(kindWords({ ...bare, difficulty: 5 })).toBe('Level 5');
    expect(kindWords(bare)).toBeUndefined();
  });

  it('are its breath and gaze', () => {
    expect(practiceLine(warrior)).toBe('Exhale. Gaze to the hand.');
    expect(practiceLine({ ...bare, breath: 'free' })).toBe('Breathe freely.');
    expect(practiceLine({ ...bare, drishti: 'urdhva' })).toBe('Gaze up.');
    expect(practiceLine(bare)).toBe('');
  });
});

describe('the key of the muscles', () => {
  const wordsOf = (engaged: FigureView['pose']['muscles']['engaged'], stretched: typeof engaged = []): ReturnType<typeof muscleWords> => muscleWords({ ...bare, muscles: { engaged, stretched } });

  it('names them by where they are, one with a side with it, and is silent about what is not there', () => {
    expect(wordsOf(['quadriceps', 'gluteus'], ['hipFlexors'])).toEqual({ working: 'Front of the thighs, buttocks', stretching: 'Front of the hips' });
    expect(wordsOf(['quadricepsL', 'gluteus'], ['gastrocnemiusR'])).toEqual({ working: 'Front of the left thigh, buttocks', stretching: 'Right calf' });
    expect(wordsOf([])).toEqual({ working: undefined, stretching: undefined });
  });

  it('has words for both sides of every muscle and for each one', () => {
    const wordsFor = (side: MuscleSide): string => MUSCLE_ENTRIES.filter((entry) => muscleAndSide(entry).side === side)
      .map((entry) => wordsOf([entry]).working?.toLowerCase()).join(' ');
    expect(wordsFor('both')).not.toMatch(/left|right|side /);
    expect(wordsFor('left').match(/left/g)).toHaveLength(MUSCLE_GROUPS.flatMap(({ muscles }) => muscles).length - 1);
    expect(wordsFor('right')).toBe(wordsFor('left').replaceAll('left', 'right'));
  });

  it('nobody meets a word of the format', () => {
    for (const { pose } of libraryPoses()) {
      const said = Object.values(muscleWords(pose)).join(' ');
      for (const id of [...pose.muscles.engaged, ...pose.muscles.stretched]) expect(said).not.toContain(id);
      expect(said).not.toContain('SIDE');
    }
  });
});

describe('below the cues', () => {
  it('cautions come first, and nothing is said about what is not there', () => {
    expect(partsOf({ ...warrior, cautions: ['Not with a sore knee'], modifications: [{ text: 'Bend it less' }] })).toEqual([
      { title: 'Take care', lines: ['Not with a sore knee'] }, { title: 'Other ways to do it', lines: ['Bend it less'] },
    ]);
    expect(partsOf({ ...warrior, cautions: [], modifications: [] })).toEqual([]);
  });
});
