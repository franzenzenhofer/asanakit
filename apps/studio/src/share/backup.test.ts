import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { mine, poseText } from '../../tests/store-documents.js';
import { LARGEST_FILE } from '../engine/received-file.js';
import { unreadable, type StoredObject } from '../store/record.js';
import { makeBackup } from './backup.js';
import { readFile } from './given.js';

const NO_DRAFTS = { drafts: [], unreadable: [] };
const NOW = new Date(2026, 11, 26, 9);
const tree = await recordOf(mine(poseText('tree', 'Tree')));

const made = async (objects: readonly StoredObject[], lost: Parameters<typeof makeBackup>[0]['unreadable'] = []) => {
  const backup = await makeBackup({ objects, unreadable: lost, drafts: NO_DRAFTS }, NOW);
  if ('fault' in backup) throw new Error(JSON.stringify(backup.fault));
  return backup;
};

describe('a backup', () => {
  it('is a file with its day in its name, and Import takes it', async () => {
    const { file, backup } = await made([tree]);
    expect(file.name).toBe('asanakit-backup-2026-12-26.asanakit.yaml');
    expect(await readFile(file.content)).toMatchObject({ several: { backupFrom: '2026-12-26', problems: [], documents: [{ id: 'tree' }] } });
    expect(backup).toEqual({ date: '2026-12-26', hashes: new Map([['pose tree', tree.hash]]) });
  });

  it('has the settings as they are stored, also those that this Studio cannot use', async () => {
    const settings = { style: 'ink', paper: 'a4', startSide: 'right' };
    const backup = await makeBackup({ objects: [tree], unreadable: [], drafts: NO_DRAFTS, settings }, NOW);
    if ('fault' in backup) throw new Error(backup.fault.code);
    expect(await readFile(backup.file.content)).toMatchObject({ several: { settings, problems: [] } });
    expect(await readFile((await made([tree])).file.content)).not.toHaveProperty('several.settings');
  });

  it('may hold nothing but what nobody can read', async () => {
    const old = { ...tree, text: 'asanakit: 3\n' };
    const { file } = await made([], [unreadable(old, { code: 'damaged-record' })]);
    expect(await file.content.text()).toContain('asanakit: 3');
  });

  it('is refused when it does not hold what it should', async () => {
    const wrong = { ...tree, hash: `sha256:${'0'.repeat(64)}` as const };
    expect(await makeBackup({ objects: [wrong], unreadable: [], drafts: NO_DRAFTS }, NOW)).toMatchObject({ fault: { code: 'failed', reason: expect.stringContaining('tree') as string } });
  });

  it('is refused with the reason when it cannot be written', async () => {
    const wrong = { ...tree, text: 'nothing' };
    expect(await makeBackup({ objects: [wrong], unreadable: [], drafts: NO_DRAFTS }, NOW)).toMatchObject({ fault: { code: 'failed' } });
  });

  it('is never larger than what Import opens, counted in bytes', async () => {
    const letters = '\u0101'.repeat(LARGEST_FILE / 2);
    const large = await recordOf(mine(poseText('large', 'Large') + `description: ${letters}\n`));
    expect(await makeBackup({ objects: [large], unreadable: [], drafts: NO_DRAFTS }, NOW)).toEqual({ fault: { code: 'too-large' } });
    const fits = await recordOf(mine(poseText('large', 'Large') + `description: ${letters.slice(1_000)}\n`));
    const { file } = await made([fits]);
    expect(file.content.size).toBeLessThanOrEqual(LARGEST_FILE);
    expect(await readFile(file.content)).toHaveProperty('several');
  });
});
