interface Drawn {
  readonly svg: string;
}

export interface PictureCache<Picture extends Drawn> {
  /** The picture under this key. It is drawn when it is not there. */
  readonly get: (key: string, draw: () => Picture) => Picture;
}

/**
 * Keeps pictures up to `room` letters of SVG. When there is no more room, those go that were not asked for the longest
 * time. It counts letters and not pictures, because a figure with muscles is longer than one of lines.
 */
export const createPictureCache = <Picture extends Drawn>(room: number): PictureCache<Picture> => {
  // A Map gives its entries back in the order in which they were put in.
  const kept = new Map<string, Picture>();
  let used = 0;

  const keep = (key: string, picture: Picture): void => {
    kept.set(key, picture);
    used += picture.svg.length;
    kept.forEach(({ svg }, oldest) => {
      if (used <= room) return;
      kept.delete(oldest);
      used -= svg.length;
    });
  };

  const get = (key: string, draw: () => Picture): Picture => {
    const known = kept.get(key);
    if (known === undefined) {
      const picture = draw();
      if (picture.svg.length <= room) keep(key, picture);
      return picture;
    }
    kept.delete(key);
    kept.set(key, known);
    return known;
  };

  return { get };
};
