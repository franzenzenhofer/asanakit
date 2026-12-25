import { describe, expect, it } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { readDocument, type KeptDocument } from './documents.js';
import { identify, type FindText } from './identity.js';
import { libraryText } from './library-text.js';

const TREE = poseText('tree', 'Tree', 10);
const TREE_LATER = poseText('tree', 'Tree', 20);
const treeHash = await contentHash(parsePose(TREE));
const laterHash = await contentHash(parsePose(TREE_LATER));

const documentOf = (text: string): KeptDocument => {
  const reading = readDocument(text);
  if ('fault' in reading) throw new Error(reading.fault.code);
  return reading.document;
};

const low = documentOf(variationText('tree-low', 'Low tree', { base: 'tree', hash: treeHash }));

const shelf = (...texts: readonly string[]): FindText => (id) => Promise.resolve(texts.find((text) => text.includes(`\nid: ${id}\n`)));
const holds = (text: string): FindText => () => Promise.resolve(text);

describe('the identity of a variation', () => {
  it('is the hash of the whole asana, and the text of the base comes along', async () => {
    const whole = poseText('tree-low', 'Low tree', 10).replace('figure:', 'difficulty: 1\nfigure:');
    expect(await identify(low, [shelf(TREE)])).toEqual({ hash: await contentHash(parsePose(whole)), base: TREE });
  });

  it('comes from the place that has the exact base, whatever the others have under this id', async () => {
    const asked: string[] = [];
    const never: FindText = (id) => { asked.push(id); return Promise.resolve(undefined); };
    expect(await identify(low, [shelf(), shelf(TREE_LATER), holds('half a docu'), holds(poseText('palm', 'Palm')), shelf(TREE), never])).toMatchObject({ base: TREE });
    expect(asked).toEqual([]);
  });
});

describe('a variation has no identity', () => {
  it('when its base is nowhere', async () => {
    expect(await identify(low, [shelf(), holds('half a docu')])).toEqual({ fault: { code: 'base-missing', name: 'Low tree', base: 'tree' } });
  });

  it('when its base is another version by now', async () => {
    expect(await identify(low, [shelf(TREE_LATER), shelf()])).toEqual({
      fault: { code: 'base-changed', name: 'Low tree', base: 'tree', hash: treeHash, found: laterHash },
    });
  });

  it('and is told about the last place that knows the base, which is the library', async () => {
    const older = poseText('tree', 'Tree', 5);
    expect(await identify(low, [holds(older), shelf(TREE_LATER)])).toMatchObject({ fault: { found: laterHash } });
  });

  it('when its base is a variation itself', async () => {
    const tree = variationText('tree', 'Tree', { base: 'palm', hash: laterHash });
    expect(await identify(low, [holds(tree)])).toEqual({ fault: { code: 'base-is-variation', name: 'Low tree', base: 'tree', itsBase: 'palm' } });
  });

  it('when it does not say which exact base it means', async () => {
    const loose = documentOf(variationText('tree-low', 'Low tree', { base: 'tree' }));
    expect(await identify(loose, [shelf(TREE)])).toEqual({ fault: { code: 'base-not-pinned', name: 'Low tree', base: 'tree' } });
  });
});

it('a sheet and a whole asana ask nobody', async () => {
  const nobody: FindText = () => Promise.reject(new Error('asked'));
  for (const text of [TREE, sheetText('monday', 'Monday', ['tree', 'warrior'])]) {
    const identity = await identify(documentOf(text), [nobody]);
    expect(Object.keys(identity)).toEqual(['hash']);
  }
});

it('every bundled asana is found by its id, and no other', async () => {
  const poses = files.filter(({ path }) => path.endsWith('.pose.yaml'));
  expect(poses.length).toBeGreaterThan(100);
  for (const { text } of poses) {
    const id = /^id: (.+)$/m.exec(text)?.[1] ?? '';
    expect(await libraryText(id)).toBe(text);
  }
  expect(await libraryText('asana')).toBeUndefined();
});
