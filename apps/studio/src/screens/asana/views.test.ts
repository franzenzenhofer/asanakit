import { describe, expect, it } from 'vitest';
import { poseText } from '../../../tests/store-documents.js';
import { libraryPose } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import { hasMuscles, isFromBehind, isMuscled, onSide, seenView, turnedRound } from './views.js';

const warrior = libraryPose('virabhadrasana-b') ?? expect.fail('no Warrior II');
const bare = listWork({ text: poseText('bare', 'Bare') }).pose ?? expect.fail('no asana');

describe('the other side', () => {
  it('turns the asana over, and back it is the very same', () => {
    expect(warrior.pose.shows).toBe('right');
    const other = onSide({ ...warrior, style: 'solid' }, { isOtherSide: true });
    expect(other).toMatchObject({ style: 'solid', pose: { shows: 'left' } });
    expect(other.hash).toBeUndefined();
    expect(onSide(warrior, { isOtherSide: false })).toBe(warrior);
  });

  it('is nothing for an asana without sides', () => {
    expect(onSide({ pose: bare }, { isOtherSide: true }).pose).toBe(bare);
  });
});

describe('muscles', () => {
  it('are drawn over the asana, and gone again with the style of before', () => {
    const view = { ...warrior, style: 'solid' } as const;
    expect(isMuscled(seenView(view, {}, { muscles: true }))).toBe(true);
    expect(seenView(view, {}, { muscles: false }).style).toBe('solid');
  });

  it('are not asked of an asana that names none, or before there is a style', () => {
    expect(hasMuscles(bare)).toBe(false);
    expect(seenView({ pose: bare, style: 'stick' }, {}, { muscles: true }).style).toBe('stick');
    expect(seenView(warrior, {}, { muscles: true }).style).toBeUndefined();
  });
});

describe('the back view', () => {
  it('is seen from behind, and then as it was meant to be seen', () => {
    const behind = turnedRound(warrior.pose, {});
    expect(isFromBehind(warrior.pose, behind)).toBe(true);
    expect(seenView(warrior, behind, { muscles: false }).camera).toBe('back');
    expect(seenView(warrior, turnedRound(warrior.pose, behind), { muscles: false }).camera).toEqual(seenView(warrior, {}, { muscles: false }).camera);
  });

  it('is on from the start for an asana that is meant to be seen from behind, and off is the front', () => {
    const pose = { ...warrior.pose, camera: 'back' } as const;
    expect(isFromBehind(pose, {})).toBe(true);
    expect(turnedRound(pose, {}).angle).toBe('front');
  });
});
