import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { FONT } from '@franzenzenhofer/asanakit-engine';

const FOLDER = '@franzenzenhofer/asanakit-engine/fonts';

/** The path of a file of the bundled font, found the way `from` finds its packages. No other font ever takes the place of one. */
const findFontFile = (file: string, from: string): string => {
  try {
    return createRequire(from).resolve(`${FOLDER}/${file}`);
  } catch (cause) {
    throw new Error(`Cannot find the font file ${FOLDER}/${file}. Install the package again.`, { cause });
  }
};

/** The paths of every face that pictures use. */
export const findFontFiles = (from: string = import.meta.url): string[] => FONT.faces.map(({ file }) => findFontFile(file, from));

/** The bytes of one face, by the name of its file: the `readFont` that a PDF asks for. */
export const readFontFile = async (file: string): Promise<Uint8Array> => readFile(findFontFile(file, import.meta.url));
