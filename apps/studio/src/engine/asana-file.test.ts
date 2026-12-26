import { expect, it } from 'vitest';
import { libraryPose } from './library.js';
import { asanaPicture, PICTURE } from './asana-file.js';

const warrior = libraryPose('virabhadrasana-b');

it('a picture of an asana for a file is the one of the engine, on white, in its own colours', () => {
  if (warrior === undefined) throw new Error('the library has no Warrior II');
  const svg = asanaPicture({ ...warrior, style: 'stick' });
  expect(svg).toMatch(new RegExp(`^<svg [^>]*width="${PICTURE.width}" height="${PICTURE.height}"`));
  expect(svg).toContain('fill="#ffffff"');
  expect(svg).not.toContain('var(--');
  expect(asanaPicture({ ...warrior, style: 'solid', side: 'left' })).toContain('data-style="solid"');
  expect(asanaPicture({ ...warrior, style: 'stick', camera: 'left' })).not.toBe(svg);
});
