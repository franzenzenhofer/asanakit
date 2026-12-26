import { useEffect, useState } from 'preact/hooks';
import type { Source } from '../../engine/work.js';
import type { Parcels } from '../../share/parcel.js';

/** The address of the Studio. A link needs nothing else of the address that is open. */
const home = (): string => `${location.origin}${location.pathname}`;

/** Packing needs the whole Library, so its code comes with the first dialog and not with the first page. */
const pack = async (source: Source): Promise<Parcels> => (await import('../../share/parcel.js')).prepare(source, home());

interface PackedSource {
  /** Undefined while they are made, and again when the text has changed meanwhile: an old one is never handed over. */
  readonly parcels: Parcels | undefined;
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

export const useParcels = (source: Source): PackedSource => {
  const [made, setMade] = useState<{ readonly of: string; readonly parcels?: Parcels }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isWanted = true;
    const show = (parcels?: Parcels): void => {
      if (isWanted) setMade({ of: source.text, ...(parcels === undefined ? {} : { parcels }) });
    };
    pack(source).then(show, (reason: unknown) => {
      console.error('asanakit Studio: nothing to share could be made.', reason);
      show();
    });
    return (): void => { isWanted = false; };
  }, [source.text, attempt]);
  const retry = (): void => {
    setMade(undefined);
    setAttempt(attempt + 1);
  };
  const current = made?.of === source.text ? made : undefined;
  return { parcels: current?.parcels, hasFailed: current !== undefined && current.parcels === undefined, retry };
};
