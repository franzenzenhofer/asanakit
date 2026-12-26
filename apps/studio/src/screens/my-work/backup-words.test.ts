import { expect, it } from 'vitest';
import { backupAgeWords, backupDoneWords, backupFaultWords } from './backup-words.js';

it.each([
  [{ changed: 3, isDue: false }, 'No backup yet'],
  [{ changed: 10, isDue: true }, 'There is no backup of your work yet, and it is only on this device.'],
  [{ days: 0, changed: 0, isDue: false }, 'Last backup today'],
  [{ days: 1, changed: 4, isDue: false }, 'Last backup yesterday'],
  [{ days: 12, changed: 4, isDue: false }, 'Last backup 12 days ago'],
  [{ days: 0, changed: 10, isDue: true }, 'Last backup today. 10 of your sheets, asanas and collections are new or changed since.'],
  [{ days: 31, changed: 1, isDue: true }, 'Last backup 31 days ago. 1 of your sheets, asanas and collections is new or changed since.'],
  [{ days: 31, changed: 0, isDue: true }, 'Last backup 31 days ago. Make a new one, or see that you still have the file.'],
])('%o is said as "%s"', (state, words) => {
  expect(backupAgeWords(state)).toBe(words);
});

it('a backup that was made says where it is, and what is special about it', () => {
  const plain = backupDoneWords({ name: 'a.yaml', unreadable: 0, isNoted: true });
  expect(plain).toBe("Your backup is the file 'a.yaml' in your downloads. Keep a copy of it away from this device. Import brings everything in it back.");
  expect(backupDoneWords({ name: 'a.yaml', unreadable: 1, isNoted: true })).toBe(`${plain} 1 entry that Studio cannot read is in it as it is.`);
  expect(backupDoneWords({ name: 'a.yaml', unreadable: 2, isNoted: false })).toBe(
    `${plain} 2 entries that Studio cannot read are in it as they are. Studio could not note the day of this backup on this device, so My work still shows the one before.`,
  );
});

it('a backup that was not made says why', () => {
  expect(backupFaultWords({ code: 'too-large' })).toMatch(/^Your work is larger than 3 MB.*no backup was made/);
  expect(backupFaultWords({ code: 'failed', reason: 'no' })).toBe('No backup was made. The reason: no');
});
