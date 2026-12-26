import { describe, expect, it } from 'vitest';
import { CAMERA_PRESET_IDS } from '../core/camera.js';
import { BONE_IDS, LANDMARK_IDS } from '../core/types.js';
import { ID_PATTERN, MUSCLE_IDS } from './index.js';
import { editDistance, idsFrom, nearestInDocument, nearestWords } from './nearest.js';

describe('nearestWords', () => {
  it.each([
    ['shinnL', BONE_IDS, ['shinL']],
    ['tighR', BONE_IDS, ['thighR']],
    ['ShinL', BONE_IDS, ['shinL']],
    ['upper_arm_left', BONE_IDS, ['upperArmL']],
    ['rightFoot', BONE_IDS, ['footR']],
    ['Left Knee', LANDMARK_IDS, ['kneeL']],
    ['hamstring', MUSCLE_IDS, ['hamstrings']],
    ['threequarter', CAMERA_PRESET_IDS, ['three-quarter']],
    ['rihgt', CAMERA_PRESET_IDS, ['right']],
  ])('knows what is meant by %s', (word, words, meant) => {
    expect(nearestWords(word, words)).toEqual(meant);
  });

  it('names both sides when none was given', () => {
    expect(nearestWords('knee', LANDMARK_IDS)).toEqual(['kneeL', 'kneeR']);
    expect(nearestWords('knee', BONE_IDS)).toEqual(['shinL', 'shinR']);
  });

  it.each([
    ['kneeL', BONE_IDS, ['shinL']], ['elbowR', BONE_IDS, ['forearmR']], ['hipJointL', BONE_IDS, ['thighL']],
    ['toeL', BONE_IDS, ['footL']], ['shinL', LANDMARK_IDS, ['ankleL', 'kneeL']], ['handR', LANDMARK_IDS, ['handTipR', 'wristR']],
  ])('leads from a joint to the bone that turns there, and from a bone to its ends: %s', (word, words, meant) => {
    expect(nearestWords(word, words)).toEqual(meant);
  });

  it.each(['banana', 'xyzzy', 'q', '', '???', 'constructor', 'the left one please'])('suggests nothing for %j', (word) => {
    for (const words of [BONE_IDS, LANDMARK_IDS, MUSCLE_IDS, CAMERA_PRESET_IDS]) expect(nearestWords(word, words)).toEqual([]);
  });
});

it('nearestWords compares ids of any usual length, and no long texts', () => {
  const id = 'triang-mukha-eka-pada-paschimottanasana-p3x9d';
  expect(nearestWords(id.replace('mukha', 'muhka'), [id])).toEqual([id]);
  expect(nearestWords('a'.repeat(51), ['a'.repeat(50)])).toEqual([]);
  expect(nearestWords('a'.repeat(50), ['a'.repeat(51)])).toEqual([]);
});

it('nearestInDocument looks up the first ten different misspelled words, each as often as it stands there', () => {
  const near = nearestInDocument();
  const slips = ['shnL', 'shnR', 'thghL', 'thghR', 'nck', 'hed', 'spne', 'ftL', 'ftR', 'hndL'];
  for (const slip of [...slips, ...slips]) expect(near(slip, BONE_IDS), slip).toEqual(nearestWords(slip, BONE_IDS));
  expect(nearestWords('hndR', BONE_IDS)).toEqual(['handR']);
  expect(near('hndR', BONE_IDS)).toEqual([]);
  expect(near('hed', ['headTop', 'heel'])).toEqual(nearestWords('hed', ['headTop', 'heel']));
});

it('editDistance counts letters added, dropped, changed and swapped', () => {
  const pairs = [['', 'abc'], ['pich', 'pitch'], ['contactt', 'contact'], ['yow', 'yaw'], ['drishit', 'drishti'], ['same', 'same']] as const;
  expect(pairs.map(([from, to]) => editDistance(from, to))).toEqual([3, 1, 1, 1, 1, 0]);
});

it('idsFrom makes ids the format accepts', () => {
  for (const text of ['Urdhva Hastāsana', '  My 2nd pose! ', 'a--b']) expect(idsFrom(text)[0]).toMatch(ID_PATTERN);
});

it('idsFrom makes an id of a name, when there is a letter for it', () => {
  expect(idsFrom('Urdhva Hastāsana (A)')).toEqual(['urdhva-hastasana-a']);
  expect(idsFrom('!?')).toEqual([]);
});
