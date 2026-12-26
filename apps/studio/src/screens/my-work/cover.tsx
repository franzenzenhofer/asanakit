import type { JSX, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ListedWork } from '../../engine/listed-work.js';
import type { SheetCover } from '../../engine/sheet-cover.js';
import type { Source } from '../../engine/work.js';
import type { StoredObject } from '../../store/record.js';
import { Figure } from '../../ui/figure.js';
import { useShownSize } from '../../ui/use-shown-size.js';

export type Work = ListedWork<StoredObject>;

/** Enough of an object to find its figure, stored or not. */
export type Pictured = ListedWork<Source & Pick<StoredObject, 'hash'>>;

/** `failed`: the figures of the Library, which the sheet names, could not be loaded. */
export type Cover = SheetCover | 'failed' | undefined;

/** Loaded with the first sheet, because the Library comes along with it. */
const coverOf = async (sheet: Source): Promise<Cover> => (await import('../../engine/sheet-cover.js')).sheetCover(sheet);

interface PlacedCover {
  /** Undefined while it is looked for, and as long as the row is far from the screen. */
  readonly cover: Cover;
  /** For the element that holds the cover. */
  readonly coverPlace: RefObject<HTMLSpanElement>;
}

/** The figure that stands for an object: the asana itself, or the first one of a sheet, which takes a moment to find. */
export const useCover = ({ object, pose }: Pictured): PlacedCover => {
  const [found, setFound] = useState<Cover>();
  const coverPlace = useRef<HTMLSpanElement>(null);
  const isNear = useShownSize(coverPlace) !== undefined;
  useEffect((): (() => void) | undefined => {
    if (pose !== undefined || !isNear) return undefined;
    let isWanted = true;
    const show = (cover: Cover): void => {
      if (isWanted) setFound(cover);
    };
    coverOf(object).then(show, (reason: unknown) => {
      console.error('asanakit Studio: no cover for a sheet.', reason);
      show('failed');
    });
    return () => {
      isWanted = false;
    };
  }, [object.text, isNear]);
  return { cover: pose === undefined ? found : { pose, hash: object.hash }, coverPlace };
};

/** What a row says when it has no figure to show. */
const NO_FIGURE = {
  empty: 'No steps yet',
  missing: 'The first asana cannot be drawn on this device',
  failed: 'Its figure could not be loaded',
} as const;

export const coverWords = (cover: Cover): string | undefined => (typeof cover === 'string' ? NO_FIGURE[cover] : undefined);

interface CoverFigureProps {
  readonly work: Pictured;
  readonly cover: Cover;
  readonly place?: 'thumb' | 'sample';
}

/** A sheet has another name than its first asana, so there the figure says whose it is. */
export const CoverFigure = ({ work, cover, place = 'thumb' }: CoverFigureProps): JSX.Element | null => {
  if (cover === undefined || typeof cover === 'string') return null;
  return <Figure view={cover} place={place} {...(work.pose === undefined ? {} : { caption: 'beside' as const })} />;
};
