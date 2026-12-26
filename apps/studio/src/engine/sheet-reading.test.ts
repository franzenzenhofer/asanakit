import { contentHash, expandSheet, parsePose, serializePose } from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { describe, expect, it } from 'vitest';
import { olderTadasana, openSite } from '../../tests/site.js';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { seenPose } from './render.js';
import { librarySheet } from './library.js';
import { missingFigures, readSheet as readWith, type SheetReading } from './sheet-reading.js';
import { createVersions } from './versions.js';
import type { Source } from './work.js';

const TREE = poseText('tree', 'Tree', 10);
const pin = await libraryHash('tadasana');
const base = await contentHash(parsePose(TREE));
const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

/** On a site that has no older drawing. */
const readSheet = async (sheet: Source): Promise<SheetReading> => readWith(sheet, createVersions((await openSite([])).load));

const stepsOf = ({ sections }: SheetReading) => sections.flatMap(({ steps }) => steps);

const bundled = async (id: string): Promise<SheetReading> => {
  const source = librarySheet(id);
  if (source === undefined) throw new Error(id);
  return readSheet(source);
};

describe('a sheet to read', () => {
  it('has the steps of a bundled sheet with the numbers and the figures of its paper', async () => {
    for (const id of ['hatha-beginner', 'ashtanga-primary']) {
      const reading = await bundled(id);
      if (reading.paper === undefined) throw new Error('no paper');
      const printed = expandSheet(reading.paper);
      expect(stepsOf(reading).flatMap(({ words }) => words.numbers)).toEqual(printed.map((_, index) => index + 1));
      for (const { figure, words: { numbers: [first = 0] } } of stepsOf(reading)) {
        if ('missing' in figure) throw new Error(figure.missing);
        expect(seenPose(figure)).toEqual(printed[first - 1]?.pose);
        expect(figure.hash).toBe(await contentHash(figure.pose));
      }
    }
  });

  it('says what a teacher needs beside a figure', async () => {
    const [first, , , , , lunge] = stepsOf(await bundled('hatha-beginner'));
    expect(first).toMatchObject({ words: { numbers: [1], name: 'Easy Pose', hold: { breaths: 10 }, breath: 'free' }, sanskrit: 'Sukhāsana' });
    expect(first?.cues.length).toBeGreaterThan(0);
    expect(lunge?.words).toMatchObject({ numbers: [6, 7], sides: ['right', 'left'], hold: { breaths: 5 } });
  });

  it('has the name, the rounds, the source and the style, and a section without steps as on paper', async () => {
    const text = mixedSheetText({ pin, base }).replace('name: Mixed\n', 'name: Mixed\ndescription: Slowly.\nprint: { style: blueprint }\nderivedFrom: [{ id: old, name: Old, hash: ' + `"${NOBODY_HAS}"` + ' }]\n')
      .replace('  - name: Practice\n', '  - { name: Later, repeat: 3, steps: [] }\n  - { name: "", steps: [] }\n  - name: Practice\n    repeat: 2\n');
    const reading = await readSheet({ text, bases: [TREE] });
    expect(reading).toMatchObject({ name: 'Mixed', description: 'Slowly.', from: { id: 'old', name: 'Old' }, sections: [{ name: 'Later', repeat: 3, steps: [] }, { name: 'Practice', repeat: 2 }] });
    expect(stepsOf(reading)[0]?.figure).toMatchObject({ style: 'blueprint' });
  });

  it('draws a step from where the sheet looks at it', async () => {
    const text = mixedSheetText({ pin, base }).replace('      - pose: tadasana\n', '      - { pose: tadasana, camera: back }\n');
    const [seen, plain] = stepsOf(await readSheet({ text, bases: [TREE] }));
    expect(seen?.figure).toMatchObject({ camera: 'back' });
    expect(plain?.figure).not.toHaveProperty('camera');
  });

  it('leads to the asanas of the library, and not to those that it carries itself', async () => {
    const steps = stepsOf(await readSheet({ text: mixedSheetText({ pin, base }), bases: [TREE] }));
    expect(steps.map(({ opens }) => opens)).toEqual([{ id: 'tadasana', isOther: false }, undefined, undefined]);
  });

  it('says when the Library has another drawing of an asana than the one it shows', async () => {
    const older = await olderTadasana();
    const { load } = await openSite([older]);
    const [first] = stepsOf(await readWith({ text: mixedSheetText({ pin: older.hash, base }), bases: [TREE] }, createVersions(load)));
    expect(first).toMatchObject({ figure: { hash: older.hash }, opens: { id: 'tadasana', isOther: true } });
  });

  it('leads nowhere from an asana that the Library no longer has', async () => {
    const gone = parsePose(TREE.replace('id: tree', 'id: tree-of-old'));
    const hash = await contentHash(gone);
    const { load } = await openSite([{ text: serializePose(gone), hash, path: `/${revisionPath(hash)}` }]);
    const [first] = stepsOf(await readWith({ text: mixedSheetText({ pin: hash, base }).replaceAll('tadasana', 'tree-of-old'), bases: [TREE] }, createVersions(load)));
    expect(first?.figure).toMatchObject({ hash });
    expect(first?.opens).toBeUndefined();
  });

  it('may have no step yet', async () => {
    expect(await readSheet({ text: 'asanakit: 3\nkind: sheet\nid: new\nname: New\n' })).toMatchObject({ name: 'New', sections: [] });
  });
});

it('a section that was taken from another sheet says from which one', async () => {
  const trail = `derivedFrom: [{ id: thursday, name: Thursday slow, hash: "${pin}" }, { id: older, name: Older, hash: "${pin}" }]`;
  const { sections } = await readSheet({
    text: `asanakit: 3\nkind: sheet\nid: new\nname: New\nsections: [{ name: Hips, steps: [{ pose: tadasana }], ${trail} }, { name: Mine, steps: [{ pose: tadasana }] }]\n`
      + `poses: [{ id: tadasana, hash: "${pin}" }]\n`,
  });
  expect(sections.map(({ name, from }) => [name, from])).toEqual([['Hips', { id: 'thursday', name: 'Thursday slow' }], ['Mine', undefined]]);
});

it('a sheet without any step has nothing to read, also when it has sections with names, as a new one has', async () => {
  const { sections } = await readSheet({ text: 'asanakit: 3\nkind: sheet\nid: new\nname: New\nsections: [{ name: Practice, steps: [] }, { name: Rest, repeat: 2, steps: [] }]\n' });
  expect(sections).toEqual([]);
});

describe('a sheet with a figure that cannot be drawn', () => {
  it('keeps the step in its place with its name and the reason, draws the others, and has no paper', async () => {
    const text = mixedSheetText({ pin: NOBODY_HAS, base }).replace('      - pose: tadasana\n', '      - { pose: tadasana, count: 3 }\n');
    const reading = await readSheet({ text, bases: [TREE] });
    expect(reading.paper).toBeUndefined();
    expect(missingFigures(reading)).toBe(1);
    expect(stepsOf(reading)).toMatchObject([
      { words: { numbers: [1], name: 'Mountain Pose', hold: { breaths: 3 } }, figure: { missing: 'other-version' } },
      { words: { numbers: [2], name: 'Palm' }, figure: { pose: { id: 'palm' } } },
      { words: { numbers: [3], name: 'Low tree' }, figure: { pose: { id: 'tree-low' } } },
    ]);
  });

  it('says of a drawing that could not be fetched that another try can help, and draws it then', async () => {
    const older = await olderTadasana();
    const site = await openSite([older]);
    const versions = createVersions(site.load);
    const text = mixedSheetText({ pin: older.hash, base: older.hash }).replace('extends: { id: tree', 'extends: { id: tadasana');
    site.answerWith('Please log in');
    const first = await readWith({ text }, versions);
    expect(stepsOf(first)).toMatchObject([
      { words: { name: 'Mountain Pose' }, figure: { missing: 'not-loaded' } }, { figure: { pose: { id: 'palm' } } },
      { words: { name: 'Low tree' }, figure: { missing: 'not-loaded' } },
    ]);
    site.answerWith(undefined);
    const second = await readWith({ text }, versions);
    expect(second.paper).toBeDefined();
    expect(stepsOf(second)[0]?.figure).toMatchObject({ hash: older.hash });
  });

  it('counts both sides of it, as on paper', async () => {
    const text = mixedSheetText({ pin: NOBODY_HAS, base }).replace('      - pose: tadasana\n', '      - { pose: tadasana, side: both }\n');
    expect(stepsOf(await readSheet({ text, bases: [TREE] })).map(({ words }) => words.numbers)).toEqual([[1, 2], [3], [4]]);
  });

  it('has an asana that nobody here knows, by the name the sheet has for it', async () => {
    const text = mixedSheetText({ pin: NOBODY_HAS, base }).replaceAll('tadasana', 'my-pose');
    expect(stepsOf(await readSheet({ text, bases: [TREE] }))[0]).toMatchObject({ words: { name: 'my-pose' }, figure: { missing: 'not-here' } });
    const labelled = text.replace('- pose: my-pose\n', '- { pose: my-pose, label: My own pose }\n');
    expect(stepsOf(await readSheet({ text: labelled, bases: [TREE] }))[0]).toMatchObject({ words: { name: 'My own pose' } });
  });

  it('still draws a variation whose base is in the sheet', async () => {
    const carried = 'asanakit: 3\nkind: sheet\nid: own\nname: Own\nsections: [{ name: A, steps: [{ pose: low }, { pose: gone }] }]\nposes:\n'
      + `  - { id: gone, hash: "${NOBODY_HAS}" }\n  - ${JSON.stringify(parsePose(TREE))}\n  - { id: low, name: Low, extends: { id: tree, hash: "${base}" } }\n`;
    expect(stepsOf(await readSheet({ text: carried, bases: [] }))).toMatchObject([{ figure: { pose: { id: 'low' } } }, { figure: { missing: 'not-here' } }]);
  });

  it('has a variation whose base is not here', async () => {
    const [, , low] = stepsOf(await readSheet({ text: mixedSheetText({ pin, base }), bases: [] }));
    expect(low).toMatchObject({ words: { name: 'Low tree' }, figure: { missing: 'not-here' } });
  });

  it('has a step that asks for a side of an asana that says none', async () => {
    const text = mixedSheetText({ pin, base }).replace('      - pose: palm\n', '      - { pose: palm, side: left }\n      - pose: palm\n');
    const [, sided, plain] = stepsOf(await readSheet({ text, bases: [TREE] }));
    expect(sided).toMatchObject({ words: { name: 'Palm', sides: ['left'] }, figure: { missing: 'no-side' } });
    expect(plain).toMatchObject({ figure: { pose: { id: 'palm' } } });
  });
});

it('only a sheet can be read as one', async () => {
  await expect(readSheet({ text: TREE })).rejects.toThrow('"tree" is no sheet');
});
