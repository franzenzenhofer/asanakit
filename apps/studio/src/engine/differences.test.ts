import { describe, expect, it } from 'vitest';
import { bundledText, libraryHash, mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { differencesBetween } from './differences.js';

const PIN = await libraryHash('tadasana');
const BASE = bundledText('tadasana');
const pose = (rest: string): { readonly text: string } => ({ text: `asanakit: 3\nkind: pose\nid: tree\n${rest}` });

describe('two versions of an asana', () => {
  it('differ in joints, the largest first, and in what is written', async () => {
    const mine = pose('name: Tree\nfigure: { joints: { shinL: 10, forearmR: 20 } }\n');
    const theirs = pose('name: Tall tree\ncues: [Breathe]\ndifficulty: 2\nfigure: { root: { yaw: 90 }, joints: { shinL: 48, forearmR: 21, head: 0.5 } }\n');
    expect(await differencesBetween(mine, theirs)).toEqual([
      "The name is 'Tall tree' and not 'Tree'",
      'The whole figure is turned another way',
      'Bent or turned another way: left knee by 38 degrees, right elbow by 1 degree, head by less than 1 degree',
      'Also different: difficulty, cues',
    ]);
  });

  it('are compared whole when they are variations', async () => {
    const mine = { text: variationText('low', 'Low', { base: 'tadasana', hash: PIN }), base: BASE };
    const theirs = { text: mine.text.replace('difficulty: 1', 'difficulty: 3'), base: BASE };
    expect(await differencesBetween(mine, theirs)).toEqual(['Also different: difficulty']);
  });

  it('that differ in many joints name some of them', async () => {
    const bent = pose('name: Tree\nfigure: { joints: { shinL: 60, shinR: 50, forearmL: 40, forearmR: 30, footL: 20, footR: 10 } }\n');
    expect(await differencesBetween(pose('name: Tree\n'), bent)).toEqual([
      'Bent or turned another way: left knee by 60 degrees, right knee by 50 degrees, left elbow by 40 degrees, right elbow by 30 degrees and 2 more',
    ]);
  });
});

describe('two versions of a sheet', () => {
  const text = mixedSheetText({ pin: PIN, base: PIN }).replace('extends: { id: tree', 'extends: { id: tadasana');
  const bases = [BASE];

  it('differ in steps, named as the sheet names them', async () => {
    const theirs = text.replace('name: Mixed', 'name: Evening\nfooter: Bye').replace('- pose: tadasana\n', '- { pose: tadasana, count: 5, label: Stand }\n').replace('      - pose: palm\n', '')
      .replace('poses:\n', '  - name: Rest\n    steps:\n      - pose: palm\n      - pose: tadasana\nposes:\n');
    expect(await differencesBetween({ text, bases }, { text: theirs, bases })).toEqual([
      "The name is 'Evening' and not 'Mixed'",
      'Sections added: Rest',
      expect.stringMatching(/^Steps in another place: Palm$/),
      'Steps changed: Stand',
      'In these steps: name, breaths',
      'Also different: footer',
    ]);
  });

  it('say what is missing', async () => {
    expect(await differencesBetween({ text, bases }, { text: text.replace('      - pose: tadasana\n', ''), bases })).toEqual(['Steps missing: Mountain Pose']);
    const unnamed = mixedSheetText({ pin: PIN, base: PIN }).replace('extends: { id: tree', 'extends: { id: tadasana').replaceAll('tadasana, hash', 'nobody, hash').replace('pose: tadasana', 'pose: nobody').replace('extends: { id: nobody', 'extends: { id: tadasana');
    expect(await differencesBetween({ text: unnamed, bases }, { text: unnamed.replace('- pose: nobody', '- { pose: nobody, side: left }'), bases })).toEqual(['Steps changed: nobody', 'In these steps: side']);
    const plain = sheetText('monday', 'Monday', ['tree', 'warrior']);
    expect(await differencesBetween({ text: plain }, { text: plain.replace('name: Monday', 'name: Friday') })).toEqual(["The name is 'Friday' and not 'Monday'"]);
    const whole = { text: poseText('tree', 'Tree') };
    expect(await differencesBetween(whole, whole)).toEqual([]);
  });
});
