import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { getRevision } from '@franzenzenhofer/asanakit-library/node';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { buildWholeLibrary, contentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { libraryPlugin } from '../vite-plugin-library.js';

const [pose] = buildWholeLibrary(files, 'the bundled library').poses.values();

let server: ViteDevServer;
let address: string;

beforeAll(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, logLevel: 'error', plugins: [libraryPlugin()], optimizeDeps: { noDiscovery: true }, server: { port: 0, ws: false },
  });
  await server.listen();
  address = `http://localhost:${(server.httpServer?.address() as AddressInfo).port}/`;
});

afterAll(() => server.close());

it('serves a version of a pose under the path it has on the site', async () => {
  const hash = await contentHash(pose as PoseSpec);
  const answer = await fetch(address + revisionPath(hash));
  expect(answer.headers.get('content-type')).toBe('application/json');
  expect(await answer.text()).toBe(await getRevision(hash));
});

it.each([revisionPath(`sha256:${'0'.repeat(64)}`), 'revisions/index.json'])(
  'answers 404 for %s, and not with the page of the app',
  async (path) => {
    expect((await fetch(address + path)).status).toBe(404);
  },
);
