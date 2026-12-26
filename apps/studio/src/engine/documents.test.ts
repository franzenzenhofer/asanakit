import { describe, expect, it } from 'vitest';
import { baseField, checkedDocument, checkedDrawn, readDocument } from './documents.js';
import { identify } from './identity.js';

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';

describe('reading a document of the teacher', () => {
  it('gives the document, and its hash does not hang on how it is written', async () => {
    const hashes = await Promise.all([POSE, `# a comment\n${POSE}tags: []\n`].map(async (text) => {
      const reading = readDocument(text);
      return 'document' in reading ? identify(reading.document, []) : reading.fault;
    }));
    expect(hashes[0]).toEqual({ hash: expect.stringMatching(/^sha256:/) as string });
    expect(hashes[1]).toEqual(hashes[0]);
  });

  it('reads the same text once', () => {
    const text = `# read once\n${POSE}`;
    expect(readDocument(text)).toBe(readDocument(`# read once\n${POSE}`));
  });

  it('gives what is wrong as data', () => {
    expect(readDocument('half a docu')).toMatchObject({ fault: { code: 'format', problems: [{ code: 'no-map' }] } });
  });

  it('does not call a mistake of the program a fault of the text', () => {
    expect(() => readDocument(undefined as unknown as string)).toThrow(TypeError);
  });
});

it('a collection is a document that has no figure, and needs no other asana to be read', () => {
  const text = 'asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree }]\n';
  expect(baseField(checkedDocument(text))).toBeUndefined();
  expect(() => checkedDrawn(text)).toThrow('the collection "course" cannot be drawn');
});
