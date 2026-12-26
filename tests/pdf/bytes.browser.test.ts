/** A PDF made in Chromium has the bytes of the one made in Node. `npm run test:browser` runs it. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, readFontFile } from '@franzenzenhofer/asanakit';
import { resolveSheet, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { sheetToPdf } from '@franzenzenhofer/asanakit-pdf';
import { type Browser, chromium, type Page } from 'playwright';
import { build, defaultClientConditions, preview, type PreviewServer } from 'vite';
import { afterAll, beforeAll, expect, test } from 'vitest';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

const library = bundledLibrary();

let folder: string;
let server: PreviewServer;
let browser: Browser;
let page: Page;

const buildPage = (outDir: string) => build({
  configFile: false,
  logLevel: 'error',
  publicDir: at('../../packages/engine/fonts'),
  resolve: { conditions: ['asanakit-source', ...defaultClientConditions] },
  build: {
    outDir,
    rollupOptions: { input: at('page.ts'), preserveEntrySignatures: 'strict', output: { entryFileNames: 'page.js' } },
  },
});

beforeAll(async () => {
  browser = await chromium.launch();
  folder = await mkdtemp(join(tmpdir(), 'pdf-browser-'));
  await buildPage(folder);
  await writeFile(join(folder, 'index.html'), '<!doctype html><title>PDF</title>');
  server = await preview({ configFile: false, logLevel: 'warn', build: { outDir: folder }, preview: { host: '127.0.0.1', port: 0 } });
  page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${(server.httpServer.address() as AddressInfo).port}/`);
}, 120_000);

afterAll(async () => {
  await browser.close();
  await server.close();
  await rm(folder, { recursive: true, force: true });
});

/** The call is text, because Vitest would turn an `import` in a function into one of its own, which no page knows. */
const madeInChromium = async (sheet: SheetSpec): Promise<Buffer> =>
  Buffer.from(await page.evaluate<number[]>(`import('/page.js').then(({ bytesOf }) => bytesOf(${JSON.stringify(sheet)}))`));

test.each([...library.sheets.values()])('$id has the same bytes in Chromium and in Node', async (authored) => {
  const { sheet } = await resolveSheet(authored, library);
  const { pdf: inNode } = await sheetToPdf(sheet, { readFont: readFontFile });
  const inChromium = await madeInChromium(sheet);
  expect(inChromium.length).toBeGreaterThan(10_000);
  expect(Buffer.compare(inChromium, inNode)).toBe(0);
});
