/** How much a phone loads from a built Studio, in KB of 1,024 bytes. */
import { gzipSync } from 'node:zlib';
import { FACES } from '../src/engine/typeface.js';
import type { BuiltStudio } from './built-studio.js';

const KB = 1024;

/** A font is packed already. The rest the site sends packed, with brotli or gzip, which differ by 2 % here. */
const sentAs = (path: string, file: Buffer): number => (/\.(woff2|png)$/.test(path) ? file : gzipSync(file)).length;

/** The page, what it names itself and what that imports at once, and the faces that the first screen waits for. */
export const firstVisitOf = async (site: BuiltStudio): Promise<ReadonlyMap<string, number>> => {
  const paths = new Set(['index.html']);
  for (const path of paths) {
    if (!/\.(html|js)$/.test(path)) continue;
    const text = await site.text(path);
    const named = path.endsWith('.html') ? text.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g) : text.matchAll(/(?:^|[;}\n])(?:import|export)[^"'();]*["']\.\/([^"']+)["']/g);
    for (const [, to = ''] of named) paths.add(to.startsWith('assets/') ? to : `assets/${to}`);
  }
  for (const { address } of FACES) {
    const face = address.replace(/^.*\/|\.ttf.*$/g, '');
    const file = site.names.find((name) => name.startsWith(`${face}-`) && name.endsWith('.woff2'));
    if (file === undefined) throw new Error(`The site has no ${face} for the screen.`);
    paths.add(`assets/${file}`);
  }
  return new Map(await Promise.all([...paths].map(async (path) => [path, sentAs(path, await site.read(path)) / KB] as const)));
};

/** What the worker of the Studio keeps on the device for the time without a connection, as it lies there. */
export const keptOf = async (site: BuiltStudio): Promise<ReadonlyMap<string, number>> => {
  const paths = [...(await site.text('sw.js')).matchAll(/"?url"?:"([^"]+)"/g)].map(([, path = '']) => path);
  return new Map(await Promise.all(paths.map(async (path) => [path, (await site.read(path)).length / KB] as const)));
};

export const sumOf = (sizes: ReadonlyMap<string, number>): number => [...sizes.values()].reduce((sum, size) => sum + size, 0);

/** The largest first, for whoever has to find out what has grown. */
export const listOf = (sizes: ReadonlyMap<string, number>): string =>
  [...sizes].sort(([, a], [, b]) => b - a).slice(0, 8).map(([path, size]) => `${Math.round(size)} KB ${path}`).join('\n');
