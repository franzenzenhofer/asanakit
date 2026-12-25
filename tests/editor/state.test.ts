import { describe, expect, it } from 'vitest';
import { blankPose } from '@franzenzenhofer/asanakit-engine';
import { emptyHistory, record, redo, undo } from '../../editor/app/state/history.js';
import { fromYaml, toYaml } from '../../editor/app/state/serialize.js';
import { createCollection, uniqueId } from '../../editor/app/state/collection.js';
import { memoryKV } from '../../editor/app/state/kv.js';
import { can } from '../../editor/app/state/entitlements.js';
import { bundledLibrary } from '../../src/cli/load.js';
import { storedPose } from './stored.js';

describe('history', () => {
  it('coalesces transient runs into one undo step and supports redo', () => {
    const a = blankPose();
    const b = { ...a, name: 'B' };
    const c = { ...a, name: 'C' };

    let history = record(emptyHistory, a, true, false);
    history = record(history, b, true, true);
    expect(history.past).toHaveLength(1);

    const undone = undo(history, c);
    expect(undone?.pose).toBe(a);
    const redone = redo(undone?.history ?? emptyHistory, undone?.pose ?? a);
    expect(redone?.pose).toBe(c);
  });
});

describe('yaml round-trip', () => {
  it('round-trips every bundled pose through toYaml/fromYaml', () => {
    const library = bundledLibrary();
    for (const pose of library.poses.values()) {
      const again = fromYaml(toYaml(pose));
      expect(again, pose.id).toEqual(pose);
    }
  });
});

describe('collection', () => {
  it('saves, replaces and removes poses behind the KV seam', () => {
    const kv = memoryKV();
    const collection = createCollection(kv);
    collection.savePose({ id: 'p1', name: 'One', yaml: storedPose('p1', 'One').yaml });
    const changed = storedPose('p1', 'One v2').yaml;
    collection.savePose({ id: 'p1', name: 'One v2', yaml: changed });
    expect(collection.myPoses.value).toHaveLength(1);
    expect(collection.myPoses.value[0]?.yaml).toBe(changed);

    const reloaded = createCollection(kv);
    expect(reloaded.myPoses.value).toHaveLength(1);

    collection.removePose('p1');
    expect(collection.myPoses.value).toHaveLength(0);
  });

  it('keeps what another tab saved when this tab saves or removes', () => {
    const kv = memoryKV();
    const here = createCollection(kv);
    createCollection(kv).savePose({ id: 'theirs', name: 'Theirs', yaml: storedPose('theirs', 'Theirs').yaml });
    here.savePose({ id: 'ours', name: 'Ours', yaml: storedPose('ours', 'Ours').yaml });
    here.removePose('ours');
    expect(createCollection(kv).myPoses.value.map((p) => p.id)).toEqual(['theirs']);
  });
});

describe('uniqueId', () => {
  it('keeps a free id and counts up from a taken one', () => {
    expect(uniqueId('my-sheet', new Set())).toBe('my-sheet');
    expect(uniqueId('my-sheet', new Set(['my-sheet']))).toBe('my-sheet-2');
    expect(uniqueId('my-sheet', new Set(['my-sheet', 'my-sheet-2', 'my-sheet-4']))).toBe('my-sheet-3');
  });
});

describe('entitlements', () => {
  it('everything is free at launch', () => {
    for (const feature of ['export-png', 'export-yaml', 'sheet-builder', 'unlimited-poses', 'view-3d'] as const) {
      expect(can(feature)).toBe(true);
    }
  });
});
