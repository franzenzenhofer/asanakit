import { useEffect, useRef, useState } from 'preact/hooks';

interface ScreenOn {
  readonly isOn: boolean;
  /** Why the browser does not keep the screen on, in its own words, after somebody asked for it. */
  readonly refusal: string | undefined;
  readonly toggle: () => void;
}

const isVisible = (): boolean => document.visibilityState === 'visible';

/**
 * Keeps the screen on until the function it gives back is called. A browser takes the lock away whenever the page is hidden,
 * so it is asked for again as soon as somebody looks at the page. `onRefusal` ends it: the screen may turn off from then on.
 */
const holdScreen = (onRefusal: (reason: string) => void): (() => void) => {
  let isWanted = true;
  let isAsking = false;
  let lock: WakeLockSentinel | undefined;

  const stop = (): void => {
    isWanted = false;
    document.removeEventListener('visibilitychange', take);
    void lock?.release();
  };

  const ask = async (): Promise<void> => {
    try {
      const given = await navigator.wakeLock.request('screen');
      if (!isWanted) return await given.release();
      lock = given;
      given.addEventListener('release', take);
    } catch (error) {
      // Refused because the page was hidden meanwhile: it is asked for again when the page is seen.
      if (!isWanted || !isVisible()) return;
      stop();
      onRefusal(error instanceof Error ? error.message : String(error));
    }
  };

  const take = (): void => {
    if (!isWanted || isAsking || !isVisible() || lock?.released === false) return;
    isAsking = true;
    void ask().finally(() => { isAsking = false; });
  };

  document.addEventListener('visibilitychange', take);
  take();
  return stop;
};

/** "Keep screen on", for as long as the screen that uses it is shown. Undefined where the browser cannot do it. */
export const useScreenOn = (): ScreenOn | undefined => {
  const [isOn, setOn] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const stop = useRef<() => void>();
  useEffect(() => (): void => stop.current?.(), []);

  const end = (reason?: string): void => {
    stop.current = undefined;
    setOn(false);
    setRefusal(reason);
  };
  const toggle = (): void => {
    if (stop.current !== undefined) {
      stop.current();
      end();
      return;
    }
    setOn(true);
    setRefusal(undefined);
    stop.current = holdScreen(end);
  };
  // The type of the browser says it is always there. An old browser has none, and neither has a page without https.
  return (navigator.wakeLock as WakeLock | undefined) === undefined ? undefined : { isOn, refusal, toggle };
};
