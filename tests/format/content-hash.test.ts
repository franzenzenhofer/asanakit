import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contentHash, parseAuthoredPose, parsePose, parseSheet } from '@franzenzenhofer/asanakit-engine';
import { HASHED_POSES, HASHED_SHEETS } from './content-hash-list.js';

const SPEC = readFileSync(new URL('../../docs/spec/format-v3.md', import.meta.url), 'utf8').split('## 12. ')[1]?.split('\n## ')[0] ?? '';

const blocks = (language: string): string[] => [...SPEC.matchAll(new RegExp(`\`\`\`${language}\n(.*?)\n\`\`\``, 'gs'))].map(([, text = '']) => text);

const [poseText = '', sheetText = ''] = blocks('yaml');
const [poseForm = '', sheetForm = ''] = blocks('json');
const [poseHash, sheetHash] = [...SPEC.matchAll(/^and the hash `(sha256:[0-9a-f]{64})`\.$/gm)].map(([, hash]) => hash);

const hashOfText = (text: string): string => `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;

describe('the test vectors of the spec', () => {
  test('agree with themselves', () => {
    expect([hashOfText(poseForm), hashOfText(sheetForm)]).toEqual([poseHash, sheetHash]);
    const sizes = [...SPEC.matchAll(/(\d+) bytes/g)].map(([, size]) => Number(size));
    expect(sizes).toEqual([Buffer.byteLength(poseForm), Buffer.byteLength(sheetForm)]);
  });

  test('the pose, in both ways to type its accents', async () => {
    for (const form of ['NFC', 'NFD']) {
      expect(await contentHash(parsePose(poseText.normalize(form)))).toBe(poseHash);
    }
  });

  test('the sheet, with the pose pinned and embedded', async () => {
    const sheet = parseSheet(sheetText);
    expect(sheet.poses).toEqual([{ id: 'test-vector', hash: poseHash }]);
    expect([await contentHash(sheet), await contentHash({ ...sheet, poses: [parseAuthoredPose(poseText)] })]).toEqual([sheetHash, sheetHash]);
  });
});

describe('the committed hashes', () => {
  test('are of 10 poses and 2 sheets, all different', () => {
    expect([HASHED_POSES.length, HASHED_SHEETS.length]).toEqual([10, 2]);
    expect(new Set([...HASHED_POSES, ...HASHED_SHEETS].map(({ hash }) => hash)).size).toBe(12);
  });

  test('of the poses', async () => {
    expect(await Promise.all(HASHED_POSES.map(({ text }) => contentHash(parsePose(text))))).toEqual(HASHED_POSES.map(({ hash }) => hash));
  });

  test('of the sheets', async () => {
    expect(await Promise.all(HASHED_SHEETS.map(({ text }) => contentHash(parseSheet(text))))).toEqual(HASHED_SHEETS.map(({ hash }) => hash));
  });
});
