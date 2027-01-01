import { describe, expect, test } from 'vitest';
import { FormatError, parseAnyPose, parsePose } from './index.js';
import {
  inBothLists, mirrorMuscle, MUSCLE_ENTRIES, muscleAndSide, muscleEntry, namedSides, notInOther, withMuscle,
} from './muscle-entry.js';
import { MUSCLE_IDS } from './vocabulary.js';

describe('the entries of a list of muscles', () => {
  test('are every muscle, and each but the one in the middle on the left and on the right', () => {
    expect(MUSCLE_ENTRIES).toHaveLength(19 + 2 * 18);
    expect(MUSCLE_ENTRIES.slice(0, 3)).toEqual(['deltoid', 'deltoidL', 'deltoidR']);
    expect(MUSCLE_ENTRIES.filter((entry) => entry.startsWith('rectusAbdominis'))).toEqual(['rectusAbdominis']);
    expect(MUSCLE_ENTRIES.filter((entry) => muscleAndSide(entry).side === 'both')).toEqual(MUSCLE_IDS);
  });

  test('fall into the muscle and its side, and come together again', () => {
    expect(muscleAndSide('quadriceps')).toEqual({ muscle: 'quadriceps', side: 'both' });
    expect(muscleAndSide('quadricepsL')).toEqual({ muscle: 'quadriceps', side: 'left' });
    expect(muscleAndSide('quadricepsR')).toEqual({ muscle: 'quadriceps', side: 'right' });
    for (const entry of MUSCLE_ENTRIES) expect(muscleEntry(muscleAndSide(entry).muscle, muscleAndSide(entry).side)).toBe(entry);
  });

  test('have one form for the muscle in the middle, whatever side is asked for', () => {
    expect(muscleEntry('rectusAbdominis', 'left')).toBe('rectusAbdominis');
  });

  test('a word that is none is an error', () => {
    expect(() => muscleAndSide('kneeL' as 'deltoid')).toThrow('there is no muscle "kneeL"');
  });

  test('have the other side as their mirror image', () => {
    expect((['quadricepsL', 'quadricepsR', 'quadriceps', 'rectusAbdominis'] as const).map(mirrorMuscle))
      .toEqual(['quadricepsR', 'quadricepsL', 'quadriceps', 'rectusAbdominis']);
  });
});

describe('two lists are compared side by side', () => {
  test('which sides a list names', () => {
    expect(namedSides(['gluteusR', 'quadriceps'], 'gluteus')).toEqual(['right']);
    expect(namedSides(['gluteusR', 'quadriceps'], 'quadriceps')).toEqual(['left', 'right']);
    expect(namedSides(['gluteusR'], 'biceps')).toEqual([]);
  });

  test('what is in both', () => {
    expect(inBothLists(['quadriceps', 'gluteusL', 'bicepsL', 'triceps'], ['quadricepsL', 'gluteus', 'bicepsR', 'triceps']))
      .toEqual(['quadricepsL', 'gluteusL', 'triceps']);
  });

  test('what is not in the other one', () => {
    expect(notInOther(['quadriceps', 'gluteusL', 'bicepsL', 'rectusAbdominis'], ['quadricepsL', 'gluteus', 'bicepsR', 'rectusAbdominis']))
      .toEqual(['quadricepsR', 'bicepsL']);
  });

  test('a list with one entry more names each muscle once', () => {
    expect(withMuscle(['gluteusL', 'biceps'], 'gluteusR')).toEqual(['gluteus', 'biceps']);
    expect(withMuscle(['gluteusL', 'biceps'], 'gluteus')).toEqual(['gluteus', 'biceps']);
    expect(withMuscle(['gluteus'], 'gluteusL')).toEqual(['gluteus']);
    expect(withMuscle(['gluteusL'], 'gluteusL')).toEqual(['gluteusL']);
    expect(withMuscle(['gluteusL'], 'biceps')).toEqual(['gluteusL', 'biceps']);
  });
});

const POSE = 'asanakit: 4\nkind: pose\nid: tree\nname: Tree\n';

const problemsOf = (muscles: string, heading = POSE): readonly string[] => {
  try {
    parseAnyPose(`${heading}muscles: ${muscles}\n`, 'a file');
  } catch (error) {
    if (error instanceof FormatError) return error.problems.map(({ message }) => message);
    throw error;
  }
  return [];
};

describe('the muscles in a file', () => {
  test('have a side, or none for both', () => {
    const { muscles } = parsePose(`${POSE}muscles: { engaged: [quadricepsL, gluteus], stretched: [quadricepsR] }\n`);
    expect(muscles).toEqual({ engaged: ['quadricepsL', 'gluteus'], stretched: ['quadricepsR'] });
  });

  test('may be in both lists, on one side and on both', () => {
    expect(problemsOf('{ engaged: [obliques, quadricepsL], stretched: [obliques, quadricepsL] }')).toEqual([]);
  });

  test('the one in the middle of the body has no side', () => {
    expect(problemsOf('{ engaged: [rectusAbdominisL] }'))
      .toEqual(['muscles.engaged.0 (line 5): there is no "rectusAbdominisL" here; did you mean "rectusAbdominis"?']);
  });

  test.each([
    ['quadriceps, quadriceps', '"quadriceps" is in this list already; keep one of them'],
    ['quadricepsL, quadricepsL', '"quadricepsL" is in this list already; keep one of them'],
    ['quadriceps, quadricepsL', '"quadriceps" means both sides, so "quadricepsL" cannot stand beside it; keep one of them'],
    ['quadricepsR, quadriceps', '"quadriceps" means both sides, so "quadricepsR" cannot stand beside it; keep one of them'],
    ['quadricepsR, quadricepsL', '"quadricepsR" and "quadricepsL" are both sides; write "quadriceps" in place of the two'],
  ])('stand once in a list: %s', (list, words) => {
    for (const key of ['engaged', 'stretched']) {
      expect(problemsOf(`{ ${key}: [gluteus, ${list}] }`)).toEqual([`muscles.${key}.2 (line 5): ${words}`]);
    }
    expect(problemsOf(`{ engaged: [${list}] }`, `${POSE}extends: { id: base }\n`)).toEqual([`muscles.engaged.1 (line 6): ${words}`]);
  });
});
