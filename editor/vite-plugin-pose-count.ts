import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { poseFiles } from './vite-plugin-poses.js';

const LLMS_TXT = fileURLToPath(new URL('llms.txt', import.meta.url));
const PLACEHOLDER = '{{poseCount}}';

const withPoseCount = async (text: string, name: string): Promise<string> => {
  if (!text.includes(PLACEHOLDER)) throw new Error(`${name} does not say ${PLACEHOLDER}: the number of poses comes from the data.`);
  return text.replaceAll(PLACEHOLDER, String((await poseFiles()).length));
};

/** Writes the number of bundled poses into the page and into llms.txt, so nobody has to type it. */
export const poseCountPlugin = (): Plugin => ({
  name: 'asanakit-pose-count',
  transformIndexHtml: (html) => withPoseCount(html, 'index.html'),
  async generateBundle(): Promise<void> {
    const source = await withPoseCount(await readFile(LLMS_TXT, 'utf8'), 'llms.txt');
    this.emitFile({ type: 'asset', fileName: 'llms.txt', source });
  },
});
