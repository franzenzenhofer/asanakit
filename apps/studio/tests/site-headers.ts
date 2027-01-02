/** What Cloudflare Pages sends with every file, read from `public/_headers`, so that the tests have the site as it is. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));

/** The headers of each rule in the `_headers` of a site, by the addresses it is for. */
export const headersByAddress = (site = PUBLIC): ReadonlyMap<string, Readonly<Record<string, string>>> => {
  const rules = new Map<string, Record<string, string>>();
  let rule: Record<string, string> = {};
  for (const line of readFileSync(join(site, '_headers'), 'utf8').split('\n').filter((text) => text !== '')) {
    if (!line.startsWith(' ')) {
      rule = {};
      rules.set(line, rule);
      continue;
    }
    const at = line.indexOf(':');
    rule[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return rules;
};

/** What a site sends with every address. */
export const headersOf = (site: string): Readonly<Record<string, string>> => {
  const headers = headersByAddress(site).get('/*');
  if (headers === undefined) throw new Error(`${site}/_headers has no rule for every address, /*.`);
  return headers;
};

export const SITE_HEADERS = headersOf(PUBLIC);
