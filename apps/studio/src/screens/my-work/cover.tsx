import type { JSX, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ListedWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import type { SheetCover } from '../../engine/sheet-cover.js';
import type { Source } from '../../engine/work.js';
import type { StoredObject } from '../../store/record.js';
import { Figure } from '../../ui/figure.js';
import { useShownSize } from '../../ui/use-shown-size.js';

export type Work = ListedWork<StoredObject>;

/** Enough of an object to find its figure, stored or not. */
export type Pictured = ListedWork<Source & Pick<StoredObject, 'hash'>>;

/** `failed`: the figures of the Library, which the sheet names, could not be loaded. */
export type Cover = SheetCover | FigureView | 'failed' | undefined;

/** Loaded with the first sheet, because the Library comes along with it. A collection has the first figure of what it holds. */
const coverOf = async ({ object, items }: Pictured): Promise<Cover> => {
  if (items !== undefined) return (await import('../collection/collection-cover.js')).collectionCover(items);
  return (await import('../../engine/sheet-cover.js')).sheetCover(object);
};

interface PlacedCover {
  /** Undefined while it is looked for, and as long as the row is far from the screen. */
  readonly cover: Cover;
  /** For the element that holds the cover. */
  readonly coverPlace: RefObject<HTMLSpanElement>;
}

/** The figure that stands for an object: the asana itself, or the first one of a sheet, which takes a moment to find. */
export const useCover = (work: Pictured): PlacedCover => {
  const { object, pose } = work;
  const [found, setFound] = useState<Cover>();
  const coverPlace = useRef<HTMLSpanElement>(null);
  const isNear = useShownSize(coverPlace) !== undefined;
  useEffect((): (() => void) | undefined => {
    if (pose !== undefined || !isNear) return undefined;
    let isWanted = true;
    const show = (cover: Cover): void => {
      if (isWanted) setFound(cover);
    };
    coverOf(work).then(show, (reason: unknown) => {
      console.error('asanakit Studio: no cover for a sheet or a collection.', reason);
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
}

/** A sheet or a collection has another name than its first asana, so there the figure says whose it is. */
export const CoverFigure = ({ work, cover }: CoverFigureProps): JSX.Element | null => {
  if (cover === undefined || typeof cover === 'string') return null;
  return <Figure view={cover} place="thumb" {...(work.pose === undefined ? {} : { caption: 'beside' as const })} />;
};
