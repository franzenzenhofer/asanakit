import { readFileSync } from 'node:fs';

const TOKENS = new URL('../../docs/design/tokens.css', import.meta.url);

/** The colour of the paper in the design: of the installed app, and of the bar of a browser around the page. */
export const readPaper = (): string => {
  const [, paper] = /--paper:\s*([^;]+);/.exec(readFileSync(TOKENS, 'utf8')) ?? [];
  if (paper === undefined) throw new Error('docs/design/tokens.css has no --paper, which is the colour of the installed app.');
  return paper;
};
