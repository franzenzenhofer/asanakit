/** Reads and closes the entries of CHANGELOG.md. An entry is what stands between two headings of the second level. */

export const CHANGELOG_FILE = 'CHANGELOG.md';

/** The heading that collects what the next version will bring. */
export const UNRELEASED = 'Unreleased';

const HEADING = '## ';

/** `## Unreleased`, or `## 1.0.0 - 2027-01-02`: a heading without a date is not an entry of a released version. */
const isHeadingOf = (line: string, name: string): boolean =>
  name === UNRELEASED
    ? line === `${HEADING}${UNRELEASED}`
    : line.startsWith(`${HEADING}${name} - `) && /^\d{4}-\d\d-\d\d$/.test(line.slice(`${HEADING}${name} - `.length));

/** The text under the heading of a version, or under "Unreleased". */
export const entryOf = (changelog: string, name: string): string => {
  const lines = changelog.split('\n');
  const start = lines.findIndex((line) => isHeadingOf(line, name));
  if (start === -1) throw new Error(`${CHANGELOG_FILE} has no entry for ${name}. \`npm run release:version\` writes it.`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith(HEADING));
  const entry = rest.slice(0, end === -1 ? undefined : end).join('\n').trim();
  if (entry === '') throw new Error(`${CHANGELOG_FILE} says nothing under ${name}: write down what changes for users.`);
  return entry;
};

/** What was unreleased becomes the entry of the version. The heading above it stays, empty, for the next one. */
export const closeUnreleased = (changelog: string, version: string, date: string): string => {
  entryOf(changelog, UNRELEASED);
  const heading = `${HEADING}${UNRELEASED}\n`;
  return changelog.replace(heading, `${heading}\n${HEADING}${version} - ${date}\n`);
};
