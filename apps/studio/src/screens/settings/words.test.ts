import { expect, it } from 'vitest';
import { refusedSettingsWords, settingsWords, stillToChooseWords, unreadSettingsWords, whyRefusedWords } from './words.js';

it('says all three settings in one line', () => {
  expect(settingsWords({ style: 'blueprint', paper: 'letter', startSide: 'left' })).toBe('figure style Ruled, and for new sheets Letter and the left side first');
  expect(settingsWords({ style: 'stick', paper: 'a4', startSide: 'right' })).toBe('figure style Hand-drawn, and for new sheets A4 and the right side first');
});

it('says why settings are not used, and what is missing meanwhile', () => {
  expect(whyRefusedWords({ field: 'style', received: 'ink' })).toBe("this Studio has no figure style 'ink'");
  expect(whyRefusedWords({ field: 'paper', received: 3 })).toBe("this Studio does not know the value of 'paper' in them");
  expect(refusedSettingsWords({ field: 'style', received: 'ink' })).toBe(
    "Your settings cannot be used, because this Studio has no figure style 'ink'. Until you choose again, asanas are drawn only in sheets, and there is no new sheet.",
  );
  expect(unreadSettingsWords({ code: 'storage-failed', reason: 'no' })).toBe(
    'Studio could not read your settings. Until it can, asanas are drawn only in sheets, and there is no new sheet. The browser says: no',
  );
  expect(unreadSettingsWords({ code: 'storage-full' })).toBe(
    'Studio could not read your settings. Until it can, asanas are drawn only in sheets, and there is no new sheet.',
  );
});

it('names what is still to be chosen before anything is stored', () => {
  expect(stillToChooseWords({ style: 'solid', startSide: 'left' })).toBe('Choose the paper size, too. Then your settings are stored.');
  expect(stillToChooseWords({ paper: 'a4' })).toBe('Choose the figure style and the start side, too. Then your settings are stored.');
  expect(stillToChooseWords({})).toBe('Choose the figure style, the paper size and the start side. Then your settings are stored.');
});
