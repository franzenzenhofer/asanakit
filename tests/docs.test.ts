/** `docs/AUTHORING.md` repeats lists that live in code. This compares and never writes: `npm run docs:update` does. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANNOTATION_TYPES, AUTHORING, BLOCK_NAMES, blocksIn, PROP_TYPES, writtenDocument,
} from '../scripts/write-docs.js';
import {
  BONE_IDS, CAMERA_PRESET_IDS, DRISHTI_IDS, LANDMARK_IDS, MUSCLE_IDS, RELATION_IDS, STYLE_IDS,
} from '@franzenzenhofer/asanakit-engine';

const committed = readFileSync(AUTHORING, 'utf8');
const written = writtenDocument(committed);

const HOW_TO_UPDATE = 'docs/AUTHORING.md differs from the code. Run: npm run docs:update';

describe('the generated blocks of docs/AUTHORING.md', () => {
  it('are each in the document exactly once', () => {
    expect(blocksIn(committed).map(({ name }) => name).sort()).toEqual([...BLOCK_NAMES].sort());
  });

  it.each(BLOCK_NAMES)('%s says what the code says', (name) => {
    const text = (document: string): string | undefined => blocksIn(document).find((block) => block.name === name)?.text;
    expect(text(committed), HOW_TO_UPDATE).toBe(text(written));
  });

  // What the writer gives is checked against the lists themselves, so that an empty table cannot pass.
  it.each([
    ['bones', BONE_IDS], ['landmarks', LANDMARK_IDS], ['cameras', CAMERA_PRESET_IDS], ['muscles', MUSCLE_IDS],
    ['drishtis', DRISHTI_IDS], ['relations', RELATION_IDS], ['styles', STYLE_IDS], ['props', PROP_TYPES], ['annotations', ANNOTATION_TYPES],
  ] as const)('%s names every entry of its list', (name, ids) => {
    const block = blocksIn(written).find((found) => found.name === name)?.text ?? '';
    expect(ids.filter((id) => !new RegExp(`[\`| ]${id}[\`|, /]`).test(block))).toEqual([]);
  });

  it('shows every relation of expect in the example above its table', () => {
    const example = /```yaml\nexpect:\n[^]*?```/.exec(committed)?.[0] ?? '';
    expect(RELATION_IDS.filter((id) => !example.includes(`{ ${id}: `))).toEqual([]);
  });

  it('refuses a marker it does not know', () => {
    expect(() => writtenDocument('<!-- generated:nothing -->\n<!-- /generated:nothing -->\n')).toThrow('nothing');
  });
});
