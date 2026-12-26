import { describe, expect, it } from 'vitest';
import {
  applyVariation, contentHash, isVariation, parseAnyPose, parseAuthoredPose, parseAuthoredSheet, parsePose, serializePose, serializeSheet, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { ownVariation } from '../../tests/shared-documents.js';
import { olderTadasana, openSite } from '../../tests/site.js';
import { bundledText, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { fileText, linkText } from './link-text.js';
import { createVersions } from './versions.js';
import type { Source } from './work.js';

/** The sheet as somebody sees it who has the library and nothing of the sender. */
const seenBy = async (text: string, bases: readonly string[] = []): Promise<SheetSpecInput> => {
  const drawable = await drawableSheet(parseAuthoredSheet(text), bases);
  if ('fault' in drawable) throw new Error(drawable.fault.code);
  return drawable.sheet;
};

const hashOfText = (text: string): Promise<string> => contentHash(parsePose(text));

/** `tree` is an own asana that only the sender has, in the version that `tree-low` was made from. */
const mixed = async (tree = poseText('tree', 'Tree')): Promise<Source> =>
  ({ text: mixedSheetText({ pin: await hashOfText(bundledText('tadasana')), base: await hashOfText(tree) }), bases: [tree] });

describe('the text of an asana in a link', () => {
  it('is the whole asana, also of a variation, and names the base at the end of the trail', async () => {
    const source = await ownVariation();
    const sent = parseAuthoredPose(await linkText(source));
    const base = parseAuthoredPose(source.base ?? '');
    expect(sent).toMatchObject({ id: 'low-mountain', name: 'Low mountain', difficulty: 1, figure: base.figure });
    expect(sent.derivedFrom).toEqual([{ id: 'tadasana', name: base.name, hash: await hashOfText(source.base ?? '') }]);
  });

  it('needs no asana that only the sender has', async () => {
    const base = poseText('tree', 'Tree', 40).replace('name: Tree\n', 'name: Tree\nby: Mira\n');
    const hash = await hashOfText(base);
    const text = `${variationText('low', 'Low', { base: 'tree', hash })}derivedFrom: [{ id: first, name: First, hash: ${hash} }]\n`;
    const sent = parseAuthoredPose(await linkText({ text, base }));
    expect(sent.figure).toEqual({ joints: { shinL: 40 } });
    expect(sent.derivedFrom).toEqual([{ id: 'first', name: 'First', hash }, { id: 'tree', name: 'Tree', hash, by: 'Mira' }]);
  });
});

describe('the text of a sheet in a link', () => {
  it('shows somebody else the same drawings', async () => {
    const source = await mixed();
    const text = await linkText(source);
    const [theirs, mine] = [await seenBy(text), await seenBy(source.text, source.bases)];
    expect(await contentHash(theirs)).toBe(await contentHash(mine));
    expect(theirs.poses?.map((pose) => 'figure' in pose && pose.figure)).toEqual(mine.poses?.map((pose) => 'figure' in pose && pose.figure));
    // Only the asana of the library is left to the reader.
    expect(parseAuthoredSheet(text).poses?.map((entry) => ('name' in entry ? 'whole' : 'pin'))).toEqual(['pin', 'whole', 'whole']);
  });

  it('keeps a variation of a library asana as it is written', async () => {
    const { text, base = '' } = await ownVariation();
    const sheet = serializeSheet({
      asanakit: 3, kind: 'sheet', id: 's', name: 'S', poses: [parseAnyPose(text)], sections: [{ name: 'A', steps: [{ pose: 'low-mountain' }] }],
    });
    const [sent] = parseAuthoredSheet(await linkText({ text: sheet, bases: [base] })).poses ?? [];
    expect(sent).toMatchObject({ id: 'low-mountain', extends: { id: 'tadasana', hash: await hashOfText(base) } });
  });

  it('passes the pin of an older drawing on, which the reader fetches by its hash', async () => {
    const hash = `sha256:${'ab'.repeat(32)}`;
    const { bases = [] } = await mixed();
    const text = await linkText({ text: mixedSheetText({ pin: hash, base: await hashOfText(bases[0] ?? '') }), bases });
    expect(parseAuthoredSheet(text).poses?.[0]).toEqual({ id: 'tadasana', hash });
  });

  it('has a pin for a library asana that carries a key of another program inside', async () => {
    const pose = parseAuthoredPose(bundledText('tadasana'));
    const noted = { ...pose, figure: { ...pose.figure, 'x-client': 'Anna' } };
    const sheet = serializeSheet({ asanakit: 3, kind: 'sheet', id: 's', name: 'S', poses: [noted], sections: [{ name: 'A', steps: [{ pose: 'tadasana' }] }] });
    expect(parseAuthoredSheet(await linkText({ text: sheet })).poses).toEqual([{ id: 'tadasana', hash: await hashOfText(bundledText('tadasana')) }]);
  });

  it('leaves out an asana that no step shows any more', async () => {
    const { text, bases = [] } = await mixed();
    const sent = await linkText({ text: text.replace('      - pose: palm\n', ''), bases });
    expect(sent).not.toContain('palm');
  });
});

describe('the text of a sheet in a file', () => {
  it('carries the older drawing that its pages show, also when nobody has fetched it yet', async () => {
    const [older, { bases: [tree = ''] = [] }] = [await olderTadasana(), await mixed()];
    const site = await openSite([older]);
    const source = { text: mixedSheetText({ pin: older.hash, base: await hashOfText(tree) }), bases: [tree] };
    const file = await fileText(source, createVersions(site.load));
    if ('fault' in file) throw new Error(`${file.fault.code} ${file.fault.count}`);
    const poses = parseAuthoredSheet(file.text).poses ?? [];
    expect(poses[0]).toMatchObject({ id: 'tadasana', figure: parseAuthoredPose(older.text).figure });
    expect(poses.every((entry) => 'name' in entry && !('extends' in entry))).toBe(true);
    expect(site.asked).toContain(older.path);
  });
});

describe('what travels', () => {
  const extras = { updated: '2026-12-26', review: { status: 'draft' as const }, 'x-client': 'Anna, bad knee' };
  const trail = [{ id: 'first', name: 'First', hash: `sha256:${'0'.repeat(64)}` as const, by: 'Ada' }];

  it('of an asana is what it says, who made it and what it comes from', async () => {
    const joints = '    shinL: 10\n    neck: { flex: 5, x-client: Anna }\n    thighL: { x-client: Anna }\n';
    const pose = { ...parseAuthoredPose(poseText('tree', 'Tree').replace('    shinL: 10\n', joints)), cues: ['Breathe'], description: 'Mine', by: 'Mira', derivedFrom: trail };
    const sent = await linkText({ text: serializePose({ ...pose, ...extras }) });
    expect(sent).not.toMatch(/x-client|Anna|updated|review/);
    expect(parseAuthoredPose(sent)).toMatchObject({ cues: ['Breathe'], description: 'Mine', by: 'Mira', derivedFrom: trail });
    expect(await hashOfText(sent)).toBe(await contentHash(pose));
  });

  it('of a sheet is the same, for the sheet, its sections, its steps and the asanas in it', async () => {
    const own = { ...parseAuthoredPose(poseText('tree', 'Tree')), by: 'Mira', derivedFrom: trail, ...extras };
    const sheet = {
      asanakit: 3 as const, kind: 'sheet' as const, id: 'monday', name: 'Monday', description: 'For all', footer: 'Studio', by: 'Mira', derivedFrom: trail,
      updated: '2026-12-26', 'x-client': 'Anna', poses: [own],
      sections: [{ name: 'A', derivedFrom: trail, 'x-client': 'Anna', steps: [{ pose: 'tree', note: 'Slowly', 'x-client': 'Anna' }] }],
    };
    const sent = await linkText({ text: serializeSheet(sheet) });
    expect(sent).not.toMatch(/x-client|Anna|updated|review/);
    expect(parseAuthoredSheet(sent)).toMatchObject({
      description: 'For all', footer: 'Studio', by: 'Mira', derivedFrom: trail, poses: [{ id: 'tree', by: 'Mira', derivedFrom: trail }],
      sections: [{ derivedFrom: trail, steps: [{ note: 'Slowly' }] }],
    });
    expect(await contentHash(parseAuthoredSheet(sent))).toBe(await contentHash(sheet));
  });
});

it('a variation written out is what the engine draws from the two texts', async () => {
  const { text, base = '' } = await ownVariation();
  const variation = parseAnyPose(text);
  if (!isVariation(variation)) throw new Error('no variation');
  expect(await hashOfText(await linkText({ text, base }))).toBe(await contentHash(applyVariation(parseAuthoredPose(base), variation)));
});
