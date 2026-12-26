import { describe, expect, it } from 'vitest';
import { blankSheet, isPin, parseAuthoredPose, parseAuthoredSheet, serializePose, serializeSheet } from '@franzenzenhofer/asanakit-engine';
import { decodeShare, encodeShare, SHARE_URL_BUDGET, sheetLink } from './share.js';
import { library } from '../state/library.js';

describe('a share link', () => {
  it('carries every library pose, in letters a link may contain', async () => {
    for (const { pose, yaml } of library().entries) {
      const text = serializePose(parseAuthoredPose(yaml, pose.id));
      const data = await encodeShare(text);
      expect(data, pose.id).toMatch(/^[\w-]+$/);
      expect(await decodeShare(data), pose.id).toBe(text);
    }
  });

  it('carries a sheet with the poses in it', async () => {
    const poses = library().entries.slice(0, 3).map(({ pose }) => pose);
    const steps = poses.map(({ id }) => ({ pose: id }));
    const text = serializeSheet({ asanakit: 3, kind: 'sheet', id: 's', name: 'Śavāsana & more', sections: [{ name: 'All', steps }], poses });
    expect(parseAuthoredSheet(await decodeShare(await encodeShare(text)))).toEqual(parseAuthoredSheet(text));
  });

  it('names the library poses of a long sheet by hash, and carries all of a short one', async () => {
    const { sheets } = library();
    const read = async (link: string | undefined) => parseAuthoredSheet(await decodeShare(link?.split('/#/s/')[1] ?? ''));
    const [long, short] = [sheets.find(({ id }) => id === 'ashtanga-primary'), sheets.find(({ id }) => id === 'surya-namaskara-a')];
    if (long === undefined || short === undefined) throw new Error('a sheet is gone');
    const [longLink, shortLink] = [await sheetLink(long, library(), 'https://a.b'), await sheetLink(short, library(), 'https://a.b')];
    expect(longLink?.length).toBeLessThanOrEqual(SHARE_URL_BUDGET);
    expect((await read(longLink)).poses?.every(isPin)).toBe(true);
    expect((await read(shortLink)).poses?.some(isPin)).toBe(false);
  });

  it('is none for a sheet that is too long even so', async () => {
    const noise = Array.from({ length: 9000 }, (_, n) => String.fromCharCode(33 + ((n * n * 7919) % 8999) % 90)).join('');
    expect(await sheetLink({ ...blankSheet(), description: noise }, library(), 'https://a.b')).toBeUndefined();
  });

  it('that was cut off is an error, not half a pose', async () => {
    const data = await encodeShare(library().entries[0]?.yaml ?? '');
    await expect(decodeShare(data.slice(0, 200))).rejects.toThrow();
  });
});
