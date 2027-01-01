import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG } from '../core/rig.js';
import { MUSCLE_IDS, type MuscleId } from '../format/vocabulary.js';
import { muscleName, type MusclePiece, MUSCLES } from './muscles.js';

describe('muscle definitions', () => {
  test('every muscle sits on a bone the rig actually has', () => {
    // Derived from the rig itself, so a new bone cannot be forgotten here.
    const bases = new Set(DEFAULT_RIG.bones.map((b) => b.id.replace(/[LR]$/, '')));
    for (const id of MUSCLE_IDS) {
      for (const bone of MUSCLES[id].pieces.map((piece) => piece.bone)) expect([...bases]).toContain(bone);
    }
  });

  test('every piece has a length', () => {
    for (const id of MUSCLE_IDS) for (const { t0, t1 } of MUSCLES[id].pieces) expect(t1, id).not.toBe(t0);
  });

  test('the names are those of the muscles, not of bones or of other muscles', () => {
    // "musculi rotatores" are small muscles of the spine: https://en.wikipedia.org/wiki/Rotatores_muscles
    expect(MUSCLES.rotatorCuff.latin).toBe('musculi supraspinatus, infraspinatus, teres minor et subscapularis');
    expect(MUSCLES.erectorSpinae.latin).toBe('musculus erector spinae');
    expect(MUSCLES.tibialisAnterior.label).toBe('Front of shin');
  });
});

test('an entry of a pose has a readable name, with its side if it has one', () => {
  expect((['quadriceps', 'quadricepsL', 'gastrocnemiusR', 'rectusAbdominis'] as const).map(muscleName))
    .toEqual(['Quadriceps', 'Quadriceps, left', 'Calves, right', 'Abdominals']);
});

/** The sources are named in muscles.ts. Where a muscle begins and ends on the body: `render/body/muscle-strips.test.ts`. */
describe('the side of its bones a muscle lies on', () => {
  /** The muscles of which every piece lies there. */
  const placed = (where: (piece: MusclePiece) => boolean): MuscleId[] =>
    MUSCLE_IDS.filter((id) => MUSCLES[id].pieces.every(where)).sort();
  const isAcross = ({ lateral, sagittal }: MusclePiece): boolean => Math.abs(lateral) > Math.abs(sagittal);

  test('front', () => {
    expect(placed(({ sagittal }) => sagittal > 0)).toEqual([
      'adductors', 'biceps', 'forearmFlexors', 'hipFlexors', 'obliques', 'pectoralis', 'quadriceps', 'rectusAbdominis', 'tibialisAnterior',
    ]);
  });

  test('back', () => {
    expect(placed(({ sagittal }) => sagittal < 0)).toEqual([
      'erectorSpinae', 'gastrocnemius', 'gluteus', 'hamstrings', 'latissimus', 'rotatorCuff', 'trapezius', 'triceps',
    ]);
  });

  test('mainly to the side, away from the middle of the body or toward it', () => {
    expect(placed((piece) => isAcross(piece) && piece.lateral > 0)).toEqual(
      ['deltoid', 'latissimus', 'obliques', 'rotatorCuff', 'serratus'],
    );
    // The first of its pieces lies in the groin, and there it is on the front as well.
    expect(MUSCLES.adductors.pieces.slice(1).every((piece) => isAcross(piece) && piece.lateral < 0)).toBe(true);
  });

  test('the shin muscle is outside', () => {
    expect(MUSCLES.tibialisAnterior.pieces[0].lateral).toBeGreaterThan(0);
  });
});
