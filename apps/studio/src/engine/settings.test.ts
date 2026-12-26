import { STYLE_IDS } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { chosenFrom, INITIAL_SETTINGS, readSettings } from './settings.js';

const RULED = { style: 'blueprint', paper: 'letter', startSide: 'left' } as const;

describe('the settings', () => {
  it('begin with the hand-drawn figure, A4 and the right side', () => {
    expect(INITIAL_SETTINGS).toEqual({ style: 'stick', paper: 'a4', startSide: 'right' });
    expect(chosenFrom(undefined)).toEqual({ settings: INITIAL_SETTINGS });
  });

  it('can name every style of the engine', () => {
    for (const style of STYLE_IDS) expect(readSettings({ ...RULED, style })).toEqual({ settings: { ...RULED, style } });
  });

  it.each([
    [{ ...RULED, style: 'ink' }, { field: 'style', received: 'ink' }],
    [{ ...RULED, style: 'toString' }, { field: 'style', received: 'toString' }],
    [{ ...RULED, paper: 'a3' }, { field: 'paper', received: 'a3' }],
    [{ style: 'stick', paper: 'a4' }, { field: 'startSide', received: undefined }],
    [{ ...RULED, sound: 'on' }, { field: 'sound', received: 'on' }],
    [null, { field: 'style', received: undefined }],
    ['blueprint', { field: '0', received: 'b' }],
  ])('%o is refused as a whole', (record, fault) => {
    expect(readSettings(record)).toEqual({ refused: fault });
    expect(chosenFrom(record)).toEqual({ settings: INITIAL_SETTINGS, refused: fault });
  });
});
