import { existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, join } from 'node:path';

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.ttf': 'font/ttf', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain',
};

interface Answer {
  readonly status: number;
  readonly file: string;
}

const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile();

/** As Cloudflare Pages does it: a path it does not have gets the nearest 404.html above it, and without one the page of the app and 200. */
const answerFor = (site: string, path: string): Answer => {
  const file = join(site, path === '/' ? 'index.html' : path);
  if (isFile(file)) return { status: 200, file };
  for (let folder = dirname(file); folder.length > site.length; folder = dirname(folder)) {
    if (isFile(join(folder, '404.html'))) return { status: 404, file: join(folder, '404.html') };
  }
  return { status: 200, file: join(site, 'index.html') };
};

const cacheOf = (path: string, status: number): string => (path.startsWith('/assets/') && status === 200 ? 'public, max-age=14400' : 'no-cache');

export interface LiveSite {
  readonly address: string;
  /** Puts another build live. What only the one before had is gone at once. */
  readonly deploy: (folder: string) => void;
  /** Every path that was asked for since the start. */
  readonly asked: string[];
  /** This path is answered with another file and 200: the page of the app, as in the middle of a deploy or behind the login page of a hotel, or any other. */
  readonly spoil: (path: string | undefined, by?: string) => void;
  /** Ends every connection and takes no new one: for a browser that is the same as no network. */
  readonly goAway: () => Promise<void>;
  readonly comeBack: () => Promise<void>;
}

/** A site that changes while pages of it are open. */
export const openLiveSite = async (folder: string): Promise<LiveSite> => {
  let live = folder;
  let spoiled: { readonly path: string | undefined; readonly by: string } | undefined;
  const asked: string[] = [];
  const send = async (path: string, response: ServerResponse): Promise<void> => {
    asked.push(path);
    if (path === '/index.html') {
      response.writeHead(308, { location: '/' }).end();
      return;
    }
    const { status, file } = path === spoiled?.path ? { status: 200, file: join(live, spoiled.by) } : answerFor(live, path);
    response.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': cacheOf(path, status) });
    response.end(await readFile(file));
  };
  const server = createServer(({ url = '/' }, response) => void send(new URL(url, 'http://site').pathname, response));
  const listen = (port: number): Promise<void> => new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
  await listen(0);
  const { port } = server.address() as AddressInfo;
  return {
    address: `http://127.0.0.1:${port}`,
    deploy: (next) => { live = next; },
    asked,
    spoil: (path, by = 'index.html') => { spoiled = { path, by }; },
    goAway: () => new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
    comeBack: () => listen(port),
  };
};
