import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { FACES, FAMILY } from '../engine/typeface.js';
import { TypefaceNotice } from './typeface-notice.js';

/**
 * Asks for the files anew each time. A face of a style sheet cannot do that: once it failed, it stays failed.
 * A face counts as loaded when the browser has read the file as a font, not when some answer has arrived.
 */
const loadTypeface = async (): Promise<void> => {
  const faces = FACES.map(({ address, weight, style }) => new FontFace(FAMILY, `url("${address}")`, { weight, style }));
  await Promise.all(faces.map((face) => face.load()));
  faces.forEach((face) => document.fonts.add(face));
};

/** Shows its children once every face is there: nothing is ever drawn or measured in a substitute. */
export const TypefaceGate = ({ children }: { readonly children: ComponentChildren }): JSX.Element | null => {
  const [attempt, setAttempt] = useState(1);
  const [failed, setFailed] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadTypeface().then(
      () => setReady(true),
      (reason: unknown) => {
        console.error('asanakit Studio: the typeface did not load.', reason);
        setFailed(attempt);
      },
    );
  }, [attempt]);

  if (ready) return <>{children}</>;
  // The notice stays while a retry runs, so the button keeps the focus. One retry at a time.
  return failed === 0 ? null : <main><TypefaceNotice onRetry={() => setAttempt(failed + 1)} /></main>;
};
