/**
 * Asks every link in every README whether it leads somewhere. It wants a network.
 *
 *   npm run check:links                    everything that can be true before a release
 *   npm run check:links -- --published     the pages of our packages on npm, in the version of this tree
 *
 * The release runs the first before it publishes and the second after it.
 */
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { brokenAddresses, byMoment, readLinks, wrongInTree } from './readme-links.js';
import { lockstepVersion, readPackages } from './release-plan.js';
import { reportFailure } from './step.js';

const refuse = (broken: readonly string[]): void => {
  if (broken.length > 0) throw new Error(`${broken.join('\n')}\nLinks that lead nowhere: ${broken.length}.`);
};

const checkLinks = async (tree: string, moment: 'before' | 'after'): Promise<string> => {
  const packages = readPackages(tree);
  const version = lockstepVersion(packages);
  const links = readLinks(tree);
  refuse(wrongInTree(tree, packages.map(({ name }) => name), links));
  const { before, after } = byMoment(links, version);
  if (moment === 'after') {
    refuse(await brokenAddresses(after));
    return `The npm pages that the READMEs link to have ${version} (${after.length} links).`;
  }
  refuse(await brokenAddresses(before));
  const later = after.map(({ readme, target }) => `\n  ${readme}: ${target}`).join('');
  return `Every link in the READMEs answers 200 (${before.length} asked). Not asked, because only the release makes them true:${later}`;
};

try {
  const { values } = parseArgs({ options: { published: { type: 'boolean', default: false } } });
  console.log(await checkLinks(fileURLToPath(new URL('..', import.meta.url)), values.published ? 'after' : 'before'));
} catch (error) {
  reportFailure(error);
}
