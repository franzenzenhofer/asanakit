import { MUSCLE_ENTRIES, MUSCLE_IDS } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { poseText } from '../../../tests/store-documents.js';
import { libraryPose, libraryPoses } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import { muscleAndSide, type MuscleSide } from '../../engine/muscle-choices.js';
import { kindWords, partsOf, practiceLine } from './words.js';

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

describe('below the cues', () => {
  it('the muscles are named by where they are', () => {
    expect(partsOf({ ...warrior, muscles: { engaged: ['quadriceps', 'gluteus'], stretched: ['hipFlexors'] } })).toEqual([
      { title: 'Muscles', lines: ['Working: front of the thighs, buttocks.', 'Stretching: front of the hips.'] },
    ]);
  });

  it('a muscle with a side is named with it', () => {
    expect(partsOf({ ...warrior, muscles: { engaged: ['quadricepsL', 'gluteus'], stretched: ['gastrocnemiusR'] } })).toEqual([
      { title: 'Muscles', lines: ['Working: front of the left thigh, buttocks.', 'Stretching: right calf.'] },
    ]);
  });

  it('every muscle has words for both sides and for each one', () => {
    const linesOf = (side: MuscleSide): string => MUSCLE_ENTRIES.filter((entry) => muscleAndSide(entry).side === side)
      .flatMap((entry) => partsOf({ ...bare, muscles: { engaged: [entry], stretched: [] } }).flatMap(({ lines }) => lines)).join(' ');
    expect(linesOf('both')).not.toMatch(/left|right|SIDE/);
    expect(linesOf('left').match(/left/g)).toHaveLength(MUSCLE_IDS.length - 1);
    expect(linesOf('right')).toBe(linesOf('left').replaceAll('left', 'right'));
  });

  it('nobody meets a word of the format', () => {
    for (const { pose } of libraryPoses()) {
      const said = partsOf(pose).flatMap(({ lines }) => lines).join(' ');
      for (const id of [...pose.muscles.engaged, ...pose.muscles.stretched]) expect(said).not.toContain(id);
      expect(said).not.toContain('undefined');
    }
  });

  it('cautions come first, and nothing is said about what is not there', () => {
    const parts = partsOf({ ...warrior, muscles: { engaged: [], stretched: [] }, cautions: ['Not with a sore knee'], modifications: [{ text: 'Bend it less' }] });
    expect(parts).toEqual([{ title: 'Take care', lines: ['Not with a sore knee'] }, { title: 'Other ways to do it', lines: ['Bend it less'] }]);
    expect(partsOf({ ...warrior, muscles: { engaged: [], stretched: [] } })).toEqual([]);
  });
});
