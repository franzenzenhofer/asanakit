import { describe, expect, it } from 'vitest';
import { parseAuthoredPose, parseAuthoredSheet, serializePose, serializeSheet } from '@franzenzenhofer/asanakit-engine';
import { decodeShare, encodeShare } from '../../editor/app/lib/share.js';
import { library } from '../../editor/app/state/library.js';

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
    const text = serializeSheet({ asanakit: 2, id: 's', name: 'Śavāsana & more', sections: [{ name: 'All', steps }], poses });
    expect(parseAuthoredSheet(await decodeShare(await encodeShare(text)))).toEqual(parseAuthoredSheet(text));
  });

  it('that was cut off is an error, not half a pose', async () => {
    const data = await encodeShare(library().entries[0]?.yaml ?? '');
    await expect(decodeShare(data.slice(0, 200))).rejects.toThrow();
  });
});
