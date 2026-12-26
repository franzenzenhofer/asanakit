import { expect, it } from 'vitest';
import { refusedSettingsWords, settingsWords, whyRefusedWords } from './words.js';

it('says all three settings in one line', () => {
  expect(settingsWords({ style: 'blueprint', paper: 'letter', startSide: 'left' })).toBe('figure style Ruled, and for new sheets Letter and the left side first');
  expect(settingsWords({ style: 'stick', paper: 'a4', startSide: 'right' })).toBe('figure style Hand-drawn, and for new sheets A4 and the right side first');
});

it('says why settings are not used, and what is drawn meanwhile', () => {
  expect(whyRefusedWords({ field: 'style', received: 'ink' })).toBe("this Studio has no figure style 'ink'");
  expect(whyRefusedWords({ field: 'paper', received: 3 })).toBe("this Studio does not know the value of 'paper' in them");
  expect(refusedSettingsWords({ field: 'style', received: 'ink' })).toBe(
    "Your settings cannot be used, because this Studio has no figure style 'ink'. Until you choose again, everything is as on a new device: figure style Hand-drawn, and for new sheets A4 and the right side first.",
  );
});
