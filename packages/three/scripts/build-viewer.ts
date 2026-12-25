/**
 * Writes dist/viewer.bundle.js: the browser viewer, three.js included, as one
 * minified script. The package ships it, so nobody who installs the CLI ever
 * needs a bundler.
 */
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const pathOf = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));

const OUT = pathOf('dist/viewer.bundle.js');

const { version } = JSON.parse(await readFile(pathOf('package.json'), 'utf8')) as { version: string };

await build({
  entryPoints: [pathOf('viewer-src/main.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  // Naming a condition replaces esbuild's default `module`, so that one is named too.
  conditions: ['asanakit-source', 'module'],
  target: 'es2022',
  outfile: OUT,
  banner: { js: `/* asanakit viewer ${version} */` },
  logLevel: 'warning',
});
console.log(`built ${OUT}`);
