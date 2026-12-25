import { createRequire } from 'node:module';
import { FONT } from '@franzenzenhofer/asanakit-engine';

const FOLDER = '@franzenzenhofer/asanakit-engine/fonts';

/** The paths of the bundled font, found the way `from` finds its packages. No other font ever takes the place of one. */
export const findFontFiles = (from: string = import.meta.url): string[] => {
  const { resolve } = createRequire(from);
  return FONT.faces.map(({ file }) => {
    try {
      return resolve(`${FOLDER}/${file}`);
    } catch (cause) {
      throw new Error(`Cannot find the font file ${FOLDER}/${file}. Install the package again.`, { cause });
    }
  });
};
