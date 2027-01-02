import { STYLE_IDS } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { chosenFrom, DRAWING_CHOICES, INITIAL_DRAWING, INITIAL_SETTINGS, readSettings, wholeSettings } from './settings.js';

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
  ])('%o is refused, and nothing takes its place', (record, fault) => {
    expect(readSettings(record)).toMatchObject({ refused: fault });
    expect(readSettings(record)).not.toHaveProperty('settings');
    expect(chosenFrom(record)).toEqual(readSettings(record));
  });

  it('keep what is right in a refused record, so that only the rest has to be chosen again', () => {
    expect(readSettings({ ...RULED, style: 'ink' })).toMatchObject({ valid: { paper: 'letter', startSide: 'left' } });
    expect(readSettings({ style: 'solid', paper: 'a3' })).toMatchObject({ valid: { style: 'solid' } });
  });

  it('keep nothing of a record with a field that nobody here knows, because it may mean something else', () => {
    for (const record of [{ ...RULED, sound: 'on' }, null, 'blueprint']) expect(readSettings(record)).toMatchObject({ valid: {} });
  });

  it('are stored when all three are chosen', () => {
    expect(wholeSettings({ style: 'solid', paper: 'a4' })).toBeUndefined();
    expect(wholeSettings({ ...RULED })).toEqual(RULED);
  });
});

describe('how everything is drawn', () => {
  it('begins as the engine draws it, with both names', () => {
    expect(INITIAL_DRAWING).toEqual({ lines: 'medium', left: 'grey', names: 'both' });
  });

  it('begins with something that is offered', () => {
    for (const [field, choices] of Object.entries(DRAWING_CHOICES)) expect(choices.map(({ value }) => value)).toContain(INITIAL_DRAWING[field as keyof typeof INITIAL_DRAWING]);
  });
});
