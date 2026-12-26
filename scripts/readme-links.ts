/**
 * The links of the READMEs: which there are, what this tree can say about them, and what the network says.
 *
 * Checked and not taken: `linkinator` 8.1.0 and `markdown-link-check` 3.15.0. Both ask addresses well, but three of our
 * rules would still be our code: npm shows the README of a package without the repository, npm's pages refuse programs, and the
 * pages of a release are there only after it. What is left of the work is a `fetch`.
 *
 * Not checked: the part of a link behind `#`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Link {
  /** The file it stands in, from the root of the repository. */
  readonly readme: string;
  readonly target: string;
}

/** A link with the address that answers for it. */
export interface Question extends Link {
  readonly ask: string;
}

/** Our files as GitHub shows them. A release starts from what is on main, so they are there before it. */
const OWN_FILE = /^https:\/\/(?:github\.com\/franzenzenhofer\/asanakit\/(?:blob|tree)|raw\.githubusercontent\.com\/franzenzenhofer\/asanakit)\/main\//;

const NPM_PAGE = 'https://www.npmjs.com/package/';
const OWN_SCOPE = '@franzenzenhofer/';
const REGISTRY = 'https://registry.npmjs.org/';

const PATIENCE_MS = 20_000;

const FENCED_CODE = /^```[^]*?^```/gm;
const INLINE_CODE = /`[^`\n]*`/g;
const TARGETS = [/\]\(([^)\s]+)/g, /\b(?:src|href)="([^"]+)"/g, /(https?:\/\/[^\s)<>"\]]*[^\s)<>"\].,;:])/g];

export const linksIn = (markdown: string): readonly string[] => {
  const text = markdown.replace(FENCED_CODE, '').replace(INLINE_CODE, '');
  return [...new Set(TARGETS.flatMap((pattern) => [...text.matchAll(pattern)].map(([, target = '']) => target)))];
};

/** Of the repository, of the Studio and of every package. One that is missing is an error of the file system. */
export const readmePaths = (tree: string): readonly string[] => [
  'README.md',
  'apps/studio/README.md',
  ...readdirSync(join(tree, 'packages')).map((name) => `packages/${name}/README.md`),
];

export const readLinks = (tree: string): readonly Link[] =>
  readmePaths(tree).flatMap((readme) => linksIn(readFileSync(join(tree, readme), 'utf8')).map((target) => ({ readme, target })));

const withoutPart = (target: string): string => target.replace(/#.*$/, '');

const wrongPath = (tree: string, { readme, target }: Link): string | undefined => {
  const isAddress = target.startsWith('https://') || target.startsWith('http://');
  if (isAddress && !OWN_FILE.test(target)) return undefined;
  if (!isAddress && readme.startsWith('packages/')) return 'npm shows this file without the repository: write the whole address';
  const path = isAddress ? target.replace(OWN_FILE, '') : join(dirname(readme), target);
  return existsSync(join(tree, withoutPart(path))) ? undefined : 'there is no such file';
};

const wrongPackage = (packages: readonly string[], { target }: Link): string | undefined => {
  const name = target.startsWith(NPM_PAGE) ? target.slice(NPM_PAGE.length) : '';
  return name.startsWith(OWN_SCOPE) && !packages.includes(name) ? 'we publish no such package' : undefined;
};

const told = ({ readme, target }: Link, fault: string): string => `${readme}: ${target}: ${fault}`;

/** What can be known without a network. `packages` are the names of the packages we publish. */
export const wrongInTree = (tree: string, packages: readonly string[], links: readonly Link[]): readonly string[] =>
  links.flatMap((link) => {
    const fault = wrongPath(tree, link) ?? wrongPackage(packages, link);
    return fault === undefined ? [] : [told(link, fault)];
  });

/**
 * npm's pages answer every program with 403, so the registry behind them is asked for the same package.
 * The pages of our own packages show a version only when it is published: they are asked `after` the release, for that version.
 */
export const byMoment = (links: readonly Link[], version: string): { readonly before: readonly Question[]; readonly after: readonly Question[] } => {
  const addresses = links.filter(({ target }) => /^https?:/.test(target));
  const isOwnPage = ({ target }: Link): boolean => target.startsWith(NPM_PAGE + OWN_SCOPE);
  const addressOf = (link: Link): string => {
    const plain = withoutPart(link.target).replace(NPM_PAGE, REGISTRY);
    return isOwnPage(link) ? `${plain}/${version}` : plain;
  };
  const questions = addresses.map((link) => ({ ...link, ask: addressOf(link) }));
  return { before: questions.filter((one) => !isOwnPage(one)), after: questions.filter(isOwnPage) };
};

const faultOf = async (address: string): Promise<string | undefined> => {
  try {
    const { status, body } = await fetch(address, { signal: AbortSignal.timeout(PATIENCE_MS) });
    await body?.cancel();
    return status === 200 ? undefined : `answers ${status}`;
  } catch (error) {
    const { cause, message } = error as Error;
    return `no answer (${cause instanceof Error ? cause.message : message})`;
  }
};

/** One after the other: most addresses are of one host, which slows down whoever asks for many at once. */
export const brokenAddresses = async (questions: readonly Question[]): Promise<readonly string[]> => {
  const faults = new Map<string, string | undefined>();
  for (const { ask } of questions) if (!faults.has(ask)) faults.set(ask, await faultOf(ask));
  return questions.flatMap((question) => {
    const fault = faults.get(question.ask);
    return fault === undefined ? [] : [told(question, fault)];
  });
};
