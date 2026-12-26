import { expect, it } from 'vitest';
import { libraryPose } from './library.js';
import { asanaPicture, asanaSource, PICTURE } from './asana-file.js';
import { identify } from './identity.js';
import { checkedDocument } from './documents.js';

const warrior = libraryPose('virabhadrasana-b');

it('a picture of an asana for a file is the one of the engine, on white, in its own colours', () => {
  if (warrior === undefined) throw new Error('the library has no Warrior II');
  const svg = asanaPicture(warrior);
  expect(svg).toMatch(new RegExp(`^<svg [^>]*width="${PICTURE.width}" height="${PICTURE.height}"`));
  expect(svg).toContain('fill="#ffffff"');
  expect(svg).not.toContain('var(--');
  expect(asanaPicture({ ...warrior, style: 'solid', side: 'left' })).toContain('data-style="solid"');
  expect(asanaPicture({ ...warrior, camera: 'left' })).not.toBe(svg);
});

it('the text of an asana of the library says exactly that asana', async () => {
  if (warrior === undefined) throw new Error('the library has no Warrior II');
  expect(await identify(checkedDocument(asanaSource(warrior.pose).text), [])).toEqual({ hash: warrior.hash });
});
