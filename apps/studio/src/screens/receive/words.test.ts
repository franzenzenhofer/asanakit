import { describe, expect, it } from 'vitest';
import { readText } from '../../share/codec.js';
import { poseText, sheetText } from '../../../tests/store-documents.js';
import { readSeveral } from '../../engine/received-file.js';
import { CHOICES, type Decision } from '../../remix/import.js';
import { unreadable } from '../../store/record.js';
import {
  choiceWords, decisionWords, fileTitle, leftInFileWords, planWords, problemWords, settingsPlanWords, settingsResultWords, refusalWords, resultWords, storedWords, type Refusal,
} from './words.js';

const base = { name: 'Low tree', base: 'tree' };
const hash = `sha256:${'0'.repeat(64)}` as const;

const EVERY = {
  'other-form': { code: 'other-form' },
  earlier: { code: 'earlier' },
  newer: { code: 'newer' },
  damaged: { code: 'damaged' },
  'too-large': { code: 'too-large' },
  'file-too-large': { code: 'file-too-large' },
  'file-unreadable': { code: 'file-unreadable' },
  'file-letters': { code: 'file-letters' },
  'no-document': { code: 'no-document' },
  format: { code: 'format', problems: [] },
  'pose-not-pinned': { code: 'pose-not-pinned', name: 'Mixed', pose: 'tree' },
  'base-not-pinned': { code: 'base-not-pinned', ...base },
  'base-missing': { code: 'base-missing', ...base },
  'base-changed': { code: 'base-changed', ...base, hash, found: hash },
  'base-is-variation': { code: 'base-is-variation', ...base, itsBase: 'palm' },
  'not-loaded': { code: 'not-loaded', names: ['Tree'] },
} as const satisfies Readonly<Record<Refusal['code'], Refusal>>;

const faultIn = (text: string): Refusal => {
  const reading = readText(text);
  if ('fault' in reading) return reading.fault;
  throw new Error('it was read');
};

describe('why something is not opened', () => {
  it.each(Object.values(EVERY))('$code has a sentence and says what helps', (fault) => {
    expect(refusalWords(fault)).toMatch(/(Ask for|Copy the whole link|Choose|Load the page again|try again)/);
    expect(refusalWords(fault)).not.toMatch(/undefined|sha256|format|YAML/);
  });

  it('names the asana that a sheet uses and does not bring', () => {
    expect(refusalWords(faultIn(sheetText('a', 'A', ['tree'])))).toBe(
      "This sheet uses the asana 'warrior' and does not bring its drawing, so it is not opened. Ask for it to be sent again.",
    );
  });

  it('gives the first reason for a text that is something else', () => {
    expect(refusalWords(faultIn('asanakit: 3\nkind: pose\nid: tree\nname: Tree\nlegs: 2\narms: 2\n'))).toMatch(/The reason: [^;]*legs.*$/);
  });
});

const HASH = { hash, earlierHashes: [] };
const MINE = { ...HASH, kind: 'sheet', id: 'a', name: 'A', text: '', createdAt: '', changedAt: '', origin: 'received' } as const;

describe('what happens to an object', () => {
  const words = (decision: Decision): string => decisionWords({ kind: 'sheet', name: 'Monday', decision });

  it.each<[Decision, string]>([
    [{ way: 'add' }, 'New'],
    [{ way: 'add-beside' }, "The Library has another version of this sheet. This one is kept beside it as 'Monday (received)'."],
    [{ way: 'replace', was: MINE }, 'This is a later version of your sheet, and takes its place.'],
    [{ way: 'skip', why: 'same', place: 'my-work' }, 'This sheet is in My work.'],
    [{ way: 'skip', why: 'same', place: 'library' }, 'This sheet is in the Library.'],
    [{ way: 'skip', why: 'older', place: 'my-work' }, 'You have a newer version of this sheet in My work.'],
    [{ way: 'ask', question: 'newer', was: MINE }, 'You have another version of this sheet, received and never changed.'],
    [{ way: 'ask', question: 'both-changed', was: MINE }, 'You have another version of this sheet in My work.'],
  ])('is said: %j', (decision, sentence) => {
    expect(words(decision)).toBe(sentence);
  });

  it('names one that nobody can read', () => {
    expect(words({ way: 'skip', why: 'unreadable', object: unreadable(MINE, { code: 'damaged-record' }) })).toContain("Studio cannot read the sheet 'A'");
  });

  it('is what the answers say, and what they lead to', () => {
    const asking = { question: 'both-changed', name: 'Monday', from: 'somebody' } as const;
    expect(CHOICES['both-changed'].map((choice) => choiceWords(choice, asking).label)).toEqual(['Keep both', 'Keep mine', 'Take theirs']);
    expect(CHOICES.newer.map((choice) => choiceWords(choice, { ...asking, question: 'newer' }).label)).toEqual(['Replace', 'Keep both']);
    expect(choiceWords('replace', { ...asking, from: 'backup' })).toEqual({ label: 'Take the one from the backup', note: 'Yours stays under Earlier versions.' });
  });

  it('is told when it is done', () => {
    const told = (['added', 'beside', 'replaced', 'left'] as const).map((outcome) => storedWords({ kind: 'pose', name: 'Tree' }, outcome));
    expect(told).toEqual([
      'This asana is in My work.', "This asana is in My work as 'Tree (received)'. The other one stays as it is.",
      'This asana is in My work now. The one before it stays under Earlier versions.', 'Nothing was changed. Your asana stays as it is.',
    ]);
  });
});

describe('a file', () => {
  const FILE = { documents: [], problems: [], places: [] };
  const document = { id: 'a', name: 'A', text: '', earlierHashes: [], origin: 'received' as const };
  const COURSE = { ...document, kind: 'collection', name: 'Course' } as const;

  it('has a title that says what it is', () => {
    const now = new Date('2026-12-26T10:00:00');
    expect(fileTitle({ ...FILE, backupFrom: '2026-12-03', documents: [COURSE] }, now)).toBe('Backup made on 3 December');
    expect(fileTitle({ ...FILE, documents: [COURSE, { ...document, kind: 'pose' }] })).toBe('Course');
    expect(fileTitle({ ...FILE, documents: [{ ...document, kind: 'pose' }, { ...document, kind: 'sheet' }, { ...document, kind: 'sheet' }] })).toBe('2 sheets and 1 asana');
    expect(fileTitle(FILE)).toBe('An empty file');
  });

  it('says what Import does, and what it did', () => {
    expect(planWords(['added', 'left', 'added', 'beside', 'replaced'], 0)).toBe('2 to add, 1 to replace, 1 to keep beside another version, 1 left as it is here.');
    expect(planWords(['added'], 1)).toBe('1 to add. 1 cannot be opened and is left out.');
    expect(planWords(['left'], 2)).toBe('Nothing to import. 2 cannot be opened and are left out.');
    expect(resultWords(['added', 'left'])).toBe('1 added, 1 left as it was.');
    expect(resultWords(['left'])).toBe('Nothing was changed.');
  });

  it('says where it is damaged', async () => {
    const reading = await readSeveral(`${poseText('tree', 'Tree')}---\nhello\n---\nkind: pose\n`);
    if (typeof reading === 'string' || !('problems' in reading)) throw new Error('it has no problems');
    const start = 'Not everything in this file is as it should be, and only what is listed here can be kept.';
    expect(problemWords(reading)).toBe(`${start} Look at line ${reading.problems[0]?.line}. Ask for it to be sent again.`);
    const [first] = reading.problems;
    if (first === undefined) throw new Error('it has no problems');
    const { line, ...nowhere } = first;
    expect(line).toBeGreaterThan(1);
    expect(problemWords({ problems: [nowhere], documents: [] })).toBe(`${start} Ask for it to be sent again.`);
    expect(problemWords({ problems: [nowhere], documents: [], backupFrom: '2026-12-03' })).toBe(`${start} Another backup may have the rest.`);
  });
});

it('a collection that means another version than the one in its file names what is missing', async () => {
  const header = `asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree, hash: "${hash}" }]\n`;
  const reading = await readSeveral(`${header}---\n${poseText('tree', 'Tree')}`);
  if (typeof reading === 'string' || !('problems' in reading)) throw new Error('it has no problems');
  expect(problemWords(reading)).toContain("can be kept. The collection means another version of 'Tree' than the one in this file, and that is missing. Look at line");
});

it('a backup names what it only carries', () => {
  expect(leftInFileWords(['Old one'])).toBe("Studio could not read 'Old one' when this backup was made. The file has it as stored, so keep the file.");
  expect(leftInFileWords(['Old one', 'b'])).toContain("'Old one', 'b' when this backup was made. The file has them");
});

it('says what happens to the settings of a backup', () => {
  const settings = { style: 'blueprint', paper: 'a4', startSide: 'right' } as const;
  expect(settingsPlanWords({ way: 'take', settings })).toBe('Your settings come with it: figure style Ruled, and for new sheets A4 and the right side first.');
  expect(settingsPlanWords({ way: 'keep', settings })).toBe('This device keeps its own settings. The backup has others: figure style Ruled, and for new sheets A4 and the right side first.');
  expect(settingsPlanWords({ way: 'refuse', refused: { field: 'style', received: 'ink' } })).toBe("The settings in this backup are left out, because this Studio has no figure style 'ink'.");
});

it('says what became of the settings of a backup', () => {
  expect(settingsResultWords(undefined)).toEqual([]);
  expect(settingsResultWords({ value: true })).toEqual(['Your settings are here too.']);
  expect(settingsResultWords({ value: false })).toEqual(['This device keeps the settings that were chosen on it.']);
  expect(settingsResultWords({ fault: { code: 'storage-full' } })).toEqual(['Your settings could not be stored. Choose them again in Settings.']);
});
