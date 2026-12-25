import { readFileSync } from 'node:fs';

const TOKENS = new URL('../../docs/design/tokens.css', import.meta.url);

/** The widths at which the layout changes, by name: `--bp-laptop` is `900px`. */
const readBreakpoints = (): ReadonlyMap<string, string> => {
  const found = readFileSync(TOKENS, 'utf8').matchAll(/(--bp-[\w-]+):\s*([^;]+);/g);
  return new Map([...found].map(([, name = '', value = '']) => [name, value]));
};

/** A media query cannot read a custom property, so the build writes the width into it. */
export const resolveBreakpoints = (query: string, breakpoints = readBreakpoints()): string =>
  query.replace(/var\((--[\w-]+)\)/g, (_all, name: string) => {
    const width = breakpoints.get(name);
    if (width === undefined) throw new Error(`docs/design/tokens.css has no breakpoint ${name}, but a media query asks for it.`);
    return width;
  });

export const breakpointsPlugin = {
  postcssPlugin: 'studio-breakpoints',
  AtRule: {
    media: (rule: { params: string }): void => {
      rule.params = resolveBreakpoints(rule.params);
    },
  },
};
