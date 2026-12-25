import { contentHash } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryPoses } from './library.js';

describe('the bundled asanas', () => {
  it('each come with the hash of their content', async () => {
    const poses = await libraryPoses();
    expect(poses.length).toBeGreaterThan(100);
    expect(new Set(poses.map(({ hash }) => hash)).size).toBe(poses.length);
    for (const { pose, hash } of poses) expect(hash).toBe(await contentHash(pose));
  });

  it('are read once', () => {
    expect(libraryPoses()).toBe(libraryPoses());
  });
});
