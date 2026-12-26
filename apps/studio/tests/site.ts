import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { contentHash, parsePose, serializePose, type ContentHash } from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { onTestFinished } from 'vitest';
import { bundledText } from './store-documents.js';

/** A drawing as the site keeps it: a whole asana under its hash. */
export interface Drawing {
  readonly text: string;
  readonly hash: ContentHash;
  readonly path: string;
}

/** `tadasana` as it could have been before somebody drew it again: with its arms out to the sides. */
export const olderTadasana = async (): Promise<Drawing> => {
  const now = parsePose(bundledText('tadasana'));
  const [left, right] = [{ azimuth: 90, elevation: 0 }, { azimuth: -90, elevation: 0 }];
  const aim = { ...now.figure.aim, upperArmL: left, forearmL: left, handL: left, upperArmR: right, forearmR: right, handR: right };
  const text = serializePose({ ...now, figure: { ...now.figure, aim } });
  const hash = await contentHash(parsePose(text));
  return { text, hash, path: `/${revisionPath(hash)}` };
};

export interface Site {
  readonly load: (path: string) => Promise<Response>;
  /** Every path that was asked for. */
  readonly asked: readonly string[];
  /** One text for everything, such as the page of a network that wants a password. `undefined`: the drawings again. */
  readonly answerWith: (text: string | undefined) => void;
}

/** A server that has these drawings, for tests in Node. */
export const openSite = async (drawings: readonly Drawing[]): Promise<Site> => {
  const asked: string[] = [];
  let other: string | undefined;
  const server = createServer(({ url = '' }, response) => {
    asked.push(url);
    const text = other ?? drawings.find(({ path }) => path === url)?.text;
    response.statusCode = text === undefined ? 404 : 200;
    response.end(text);
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  return { load: (path) => fetch(`http://127.0.0.1:${port}${path}`), asked, answerWith: (text) => { other = text; } };
};
