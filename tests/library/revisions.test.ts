import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  applyVariation, buildWholeLibrary, contentHash, parsePose, renderSvg, solvePose, type ContentHash, type PoseSpec, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { getRevision } from '@franzenzenhofer/asanakit-library/node';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { revisionOf, revisionProblems, REVISED_PACKAGE, writeRevisions } from '../../scripts/revisions.js';

// Only `npm run revisions:update` writes the folder in the repository. Every fault here is planted in a copy.

const poses = [...bundledLibrary().poses.values()];

let library: string;

beforeEach(async () => {
  library = await mkdtemp(join(tmpdir(), 'revisions-'));
});

afterEach(() => rm(library, { recursive: true }));

const oneOf = (from: readonly PoseSpec[], id: string): PoseSpec => {
  const found = from.find((pose) => pose.id === id);
  if (found === undefined) throw new Error(`no pose ${id}`);
  return found;
};

const boat = oneOf(poses, 'navasana');
const boatHash = await contentHash(boat);
const boatPath = revisionPath(boatHash);

describe('the versions of the bundled poses', () => {
  it('hold every pose as it is now, and nothing in the folder was changed, deleted or slipped in', async () => {
    expect(await revisionProblems(REVISED_PACKAGE, poses), 'after a change of a pose: npm run revisions:update').toEqual([]);
  });

  it('draw what the pose files draw', async () => {
    for (const now of poses) {
      const kept = parsePose(await getRevision(await contentHash(now)));
      expect(solvePose(kept), now.id).toEqual(solvePose(now));
      expect(renderSvg(kept, { title: true }), now.id).toBe(renderSvg(now, { title: true }));
    }
  });
});

describe('a fault in the folder', () => {
  beforeEach(() => cp(join(REVISED_PACKAGE, 'revisions'), join(library, 'revisions'), { recursive: true }));

  const boatFile = (): string => join(library, boatPath);
  const problems = (): Promise<readonly string[]> => revisionProblems(library, poses);

  it('is found when a file was changed', async () => {
    const text = await readFile(boatFile(), 'utf8');
    await writeFile(boatFile(), text.replace('"navasana"', '"canoe"'));
    expect(await problems()).toEqual([expect.stringContaining(`${boatPath} was changed: its text has the hash sha256:`)]);
  });

  it('is found when a file says the same in other words', async () => {
    await writeFile(boatFile(), `${await readFile(boatFile(), 'utf8')}\n`);
    expect(await problems()).toEqual([expect.stringContaining(`${boatPath} was changed: its text has the hash sha256:`)]);
  });

  it('is found when a file was deleted', async () => {
    await rm(boatFile());
    expect(await problems()).toEqual([`${boatPath} is gone, and the index lists it as a version of navasana`]);
  });

  it('is found when a file is not in the index', async () => {
    await writeFile(join(library, 'revisions/other.pose.json'), '');
    expect(await problems()).toEqual(['revisions/other.pose.json is not in the index']);
  });

  it('is found when the index lists a version under another pose', async () => {
    const file = join(library, 'revisions/index.json');
    const index = JSON.parse(await readFile(file, 'utf8')) as Record<string, string[]>;
    await writeFile(file, JSON.stringify({
      ...index, navasana: index['navasana']?.filter((hash) => hash !== boatHash), bakasana: [...(index['bakasana'] ?? []), boatHash],
    }));
    expect(await problems()).toEqual([
      `${boatPath} is a version of navasana, and the index lists it as one of bakasana`,
      `navasana is not recorded as it is now, with the hash ${boatHash}`,
    ]);
  });

  it('is found when a pose has changed and nobody recorded it', async () => {
    const changed = { ...boat, name: 'Ship' };
    expect(await revisionProblems(library, [changed])).toEqual([
      `navasana is not recorded as it is now, with the hash ${await contentHash(changed)}`,
    ]);
  });

  // What a change of the format leaves when nobody converts the folder: the text has its hash, and this reader refuses it.
  it('is found when a version is not of the present format', async () => {
    const text = '{"asanakit":2,"id":"navasana"}';
    const hash: ContentHash = `sha256:${createHash('sha256').update(text).digest('hex')}`;
    await writeRevisions(library, [{ id: 'navasana', hash, text }]);
    expect(await revisionProblems(library, [])).toEqual([expect.stringMatching(/^revisions\/\w+\.pose\.json.*2.*3/s)]);
  });
});

describe('a variation', () => {
  const TREE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\nfigure:\n  joints: { shinR: 90 }\n';
  const ARMS = 'asanakit: 3\nkind: pose\nid: tree-arms\nname: Tree, arms up\nextends: { id: tree }\nfigure:\n  joints: { upperArmL: 170 }\n';

  /** The base with this text and its variation, whole, as every library gives them out. */
  const read = (base: string): readonly PoseSpec[] =>
    [...buildWholeLibrary([{ path: 'tree.pose.yaml', text: base }, { path: 'arms.pose.yaml', text: ARMS }], 'two poses').poses.values()];

  it('of the library keeps its drawing when its base has changed since', async () => {
    const [before, after] = [read(TREE), read(TREE.replace('90', '40'))];
    await mkdir(join(library, 'revisions'));
    await writeRevisions(library, await Promise.all([...before, ...after].map(revisionOf)));
    expect(await revisionProblems(library, after)).toEqual([]);

    const [old, now] = [oneOf(before, 'tree-arms'), oneOf(after, 'tree-arms')];
    const kept = parsePose(await readFile(join(library, revisionPath(await contentHash(old))), 'utf8'));
    expect(renderSvg(kept)).toBe(renderSvg(old));
    expect(renderSvg(kept)).not.toBe(renderSvg(now));
  });

  it('of a teacher finds the version of its base that it was made from, by the hash in `extends`', async () => {
    const own: VariationSpec = {
      asanakit: 3, kind: 'pose', id: 'my-boat', name: 'My boat', extends: { id: boat.id, hash: boatHash }, breath: 'inhale',
    };
    const kept = parsePose(await getRevision(boatHash));
    expect(await contentHash(applyVariation(kept, own))).toBe(await contentHash(applyVariation(boat, own)));
  });
});
