import { useEffect, useState } from 'preact/hooks';

/** How often an open Studio asks for a new version, in milliseconds. It also asks whenever somebody comes back to it. */
const PACE = 60 * 60_000;

/** The first page is drawn and at rest before the worker begins to load the rest of the app, in milliseconds. */
const REST = 2000;

/** The scripts and styles this page was started with. Their addresses change with every change of the app. */
const ownFiles = (): string[] =>
  [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"]')]
    .map((element) => new URL('src' in element ? element.src : element.href).pathname);

/** Whether this page is of the version that the worker keeps. */
const isCurrent = (worker: ServiceWorker): Promise<boolean> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<boolean>): void => {
      port1.close();
      resolve(data);
    };
    worker.postMessage(ownFiles(), [port2]);
  });

const register = (): Promise<ServiceWorkerRegistration> => navigator.serviceWorker.register('/sw.js');

/** Registers again each time: when the first version could not be fetched as a whole, the browser has forgotten the registration. */
const update = async (): Promise<void> => { await (await register()).update(); };

const askForUpdates = async (signal: AbortSignal): Promise<void> => {
  await register();
  const ask = (): void => {
    if (document.visibilityState === 'visible') update().catch(() => { /* There is no connection. The next time will do. */ });
  };
  const timer = setInterval(ask, PACE);
  signal.addEventListener('abort', () => clearInterval(timer));
  document.addEventListener('visibilitychange', ask, { signal });
};

/**
 * Keeps the Studio on this device for the time without a connection, and tells when a newer version than this page is there.
 * The answer is the worker that has it, so that the version after that one is another answer.
 */
export const useNewVersion = (): ServiceWorker | undefined => {
  const [newer, setNewer] = useState<ServiceWorker>();

  useEffect(() => {
    // Without https there is no worker. While somebody works on the app, a kept file would hide a change.
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return undefined;
    const ended = new AbortController();
    const look = async (): Promise<void> => {
      const { controller } = navigator.serviceWorker;
      if (controller !== null && !await isCurrent(controller)) setNewer(controller);
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => void look(), { signal: ended.signal });
    void look();
    const timer = setTimeout(() => {
      askForUpdates(ended.signal).catch((reason: unknown) => {
        console.error('asanakit Studio: it cannot be kept for the time without a connection.', reason);
      });
    }, REST);
    return (): void => {
      clearTimeout(timer);
      ended.abort();
    };
  }, []);

  return newer;
};
