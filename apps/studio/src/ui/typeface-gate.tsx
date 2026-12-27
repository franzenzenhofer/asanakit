import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { FACES, FAMILY, PAGE_FACE, type Face } from '../engine/typeface.js';
import { TypefaceNotice } from './typeface-notice.js';
import { useNewVersion } from './use-new-version.js';

const faceFrom = (source: string | ArrayBuffer, { weight, style }: Face): FontFace => new FontFace(FAMILY, source, { weight, style });

const faceOf = (face: Face): FontFace => faceFrom(`url("${face.address}")`, face);

/**
 * A face counts as loaded when the browser has read the file as a font, not when some answer has arrived. The browser and the worker
 * may keep a wrong answer for a long time, so after one the site itself is asked, and what it says takes that place.
 */
const loadFace = async (face: Face): Promise<FontFace> => {
  try {
    return await faceOf(face).load();
  } catch {
    const answer = await fetch(face.address, { cache: 'reload' });
    return faceFrom(await answer.arrayBuffer(), face).load();
  }
};

/** Asks for the files anew each time. A face of a style sheet cannot do that: once it failed, it stays failed. */
const loadTypeface = async (): Promise<void> => {
  const faces = await Promise.all(FACES.map(loadFace));
  faces.forEach((face) => document.fonts.add(face));
  // Only named here. The browser loads it when a page of a sheet is shown.
  document.fonts.add(faceOf(PAGE_FACE));
};

/**
 * Instead of the Studio. A later version may have what is missing here, so it is looked for as on every other page. There is no work
 * on this page yet, so Retry goes to that version at once.
 */
const WithoutTypeface = ({ onRetry }: { readonly onRetry: () => void }): JSX.Element => {
  const newer = useNewVersion();
  return <main><TypefaceNotice onRetry={newer === undefined ? onRetry : (): void => location.reload()} /></main>;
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
  return failed === 0 ? null : <WithoutTypeface onRetry={() => setAttempt(failed + 1)} />;
};
