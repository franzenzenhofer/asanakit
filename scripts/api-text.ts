/** The look of the declarations in an API report: made for reading a diff, not for a compiler. */

/** Longer than this, a list gets a line for each member, so that a diff shows the member and not the list. */
const LINE = 120;

const STEP = '    ';

/** Indent a text whose lines start at the margin by the brackets that are open. */
export const indented = (text: string): string => {
  let depth = 0;
  return text
    .split('\n')
    .map((line) => {
      if (line.startsWith('}')) depth -= 1;
      const placed = STEP.repeat(depth) + line;
      if (line.endsWith('{')) depth += 1;
      return placed;
    })
    .join('\n');
};

const quotedMembers = (text: string): string[] => text.match(/"[^"]*"/g) ?? [];

/** The compiler lists the words of a union in the order it met them, which a change in any other file can turn around. */
export const withSortedUnions = (text: string): string =>
  text.replace(/"[^"]*"(?: \| "[^"]*")+/g, (union) => quotedMembers(union).sort().join(' | '));

/** A tuple or a union of names, one name to a line. Any other long line stays: it is one signature. */
export const breakLongLine = (line: string): string => {
  if (line.length <= LINE) return line;
  const margin = /^ */.exec(line)?.[0] ?? '';
  const next = `\n${margin}${STEP}`;
  const tuple = /^(.*\[)((?:"[^"]*"(?:, )?)+)(\].*)$/.exec(line);
  if (tuple !== null) {
    return `${tuple[1]}${next}${quotedMembers(tuple[2] ?? '').join(`,${next}`)},\n${margin}${tuple[3]}`;
  }
  const union = /^(.*?)((?:"[^"]*" \| )+"[^"]*")(.*)$/.exec(line);
  if (union === null) return line;
  return `${union[1]}${next}| ${quotedMembers(union[2] ?? '').join(`${next}| `)}${union[3]}`;
};
